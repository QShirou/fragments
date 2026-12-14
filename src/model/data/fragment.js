// Use crypto.randomUUID() to create unique IDs, see:
// https://nodejs.org/api/crypto.html#cryptorandomuuidoptions
const { randomUUID } = require('crypto');
// Use https://www.npmjs.com/package/content-type to create/parse Content-Type headers
const contentType = require('content-type');
const { formatsFor } = require('./conversions');

// Set the maximum number of versions to keep for each fragment. Default is 10 if not set in environment variable.
const MAX_VERSIONS = parseInt(process.env.MAX_FRAGMENT_VERSIONS, 10) || 10;
const versionKey = (id, n) => `${id}.v${n}`;

// Functions for working with fragment metadata/data using our DB
const {
  readFragment,
  writeFragment,
  readFragmentData,
  writeFragmentData,
  listFragments,
  deleteFragment,
  deleteFragmentData,
} = require('./index');

const SUPPORTED_TYPES = [
  'text/plain',
  'text/plain; charset=utf-8',
  'text/markdown',
  'text/html',
  'text/csv',
  'application/json',
  'application/yaml',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
];

class Fragment {
  constructor({ id, ownerId, created, updated, type, size = 0, version = 1, versions = [] }) {
    if (!ownerId) {
      throw new Error('ownerId is required');
    }

    if (!type) {
      throw new Error('type is required');
    }

    if (!Fragment.isSupportedType(type)) {
      throw new Error(`unsupported type: ${type}`);
    }

    if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) {
      throw new Error(`size must be a non-negative number, got ${size}`);
    }

    const now = new Date().toISOString();
    this.id = id || randomUUID();
    this.ownerId = ownerId;
    this.created = created || now;
    this.updated = updated || now;
    this.type = type;
    this.size = size;
    this.version = version;
    this.versions = [...versions]; // copy, so instances never share one array
  }

  /**
   * Get all fragments (id or full) for the given user
   * @param {string} ownerId user's hashed email
   * @param {boolean} expand whether to expand ids to full fragments
   * @returns Promise<Array<Fragment>>
   */
  static async byUser(ownerId, expand = false) {
    const fragments = await listFragments(ownerId, expand);
    if (!expand) {
      return fragments;
    }

    return fragments.map((fragment) => {
      const metadata = typeof fragment === 'string' ? JSON.parse(fragment) : fragment;
      return new Fragment(metadata);
    });
  }

  /**
   * Gets a fragment for the user by the given id.
   * @param {string} ownerId user's hashed email
   * @param {string} id fragment's id
   * @returns Promise<Fragment>
   */
  static async byId(ownerId, id) {
    const fragment = await readFragment(ownerId, id);
    if (!fragment) {
      throw new Error(`fragment not found for ownerId=${ownerId} and id=${id}`);
    }

    return new Fragment(fragment);
  }

  /**
   * Delete the user's fragment data and metadata for the given id
   * @param {string} ownerId user's hashed email
   * @param {string} id fragment's id
   * @returns Promise<void>
   */
  static delete(ownerId, id) {
    return deleteFragment(ownerId, id);
  }

  /**
   * Saves the current fragment (metadata) to the database
   * @returns Promise<void>
   */
  save() {
    this.updated = new Date().toISOString();
    return writeFragment(this);
  }

  /**
   * Gets the fragment's data from the database
   * @returns Promise<Buffer>
   */
  getData() {
    return readFragmentData(this.ownerId, this.id);
  }

  /**
   * Set's the fragment's data in the database
   * @param {Buffer} data
   * @returns Promise<void>
   */
  async setData(data) {
    if (!Buffer.isBuffer(data)) {
      throw new Error('data must be a Buffer');
    }

    this.size = data.length;
    await writeFragmentData(this.ownerId, this.id, data);
    await this.save();
  }

  /**
   * Returns the mime type (e.g., without encoding) for the fragment's type:
   * "text/html; charset=utf-8" -> "text/html"
   * @returns {string} fragment's mime type (without encoding)
   */
  get mimeType() {
    const { type } = contentType.parse(this.type);
    return type;
  }

  /**
   * Returns true if this fragment is a text/* mime type
   * @returns {boolean} true if fragment's type is text/*
   */
  get isText() {
    return this.mimeType.startsWith('text/');
  }

  /**
   * Returns the formats into which this fragment type can be converted
   * @returns {Array<string>} list of supported mime types
   */
  get formats() {
    return formatsFor(this.mimeType);
  }

  /**
   * Returns true if we know how to work with this content type
   * @param {string} value the Content-Type value to check
   * @returns {boolean} true if we support this Content-Type (i.e., type/subtype)
   */
  static isSupportedType(value) {
    try {
      const { type } = contentType.parse(value);
      return SUPPORTED_TYPES.includes(type.toLowerCase());
    } catch {
      return false;
    }
  }

  /**
   * Saves the current data as an archived version, then bumps the version number.
   * @param {Buffer} [current] the current data, if the caller already has it
   */
  async archiveCurrent(current) {
    const data = current ?? (await this.getData());
    await writeFragmentData(this.ownerId, versionKey(this.id, this.version), data);
    this.versions.push({ version: this.version, size: this.size, updated: this.updated });
    this.version += 1;

    while (this.versions.length > MAX_VERSIONS) {
      const oldest = this.versions.shift();
      await deleteFragmentData(this.ownerId, versionKey(this.id, oldest.version));
    }
  }

  hasVersion(n) {
    return n === this.version || this.versions.some((v) => v.version === n);
  }

  getVersionData(n) {
    if (!this.hasVersion(n)) {
      throw new Error(`version ${n} not found`);
    }
    return n === this.version
      ? this.getData()
      : readFragmentData(this.ownerId, versionKey(this.id, n));
  }

  listVersions() {
    return [
      ...this.versions.map((v) => ({ ...v, current: false })),
      { version: this.version, size: this.size, updated: this.updated, current: true },
    ];
  }

  /** Deletes every archived version's data, then the fragment itself. */
  async deleteWithVersions() {
    await Promise.all(
      this.versions.map((v) => deleteFragmentData(this.ownerId, versionKey(this.id, v.version)))
    );
    await Fragment.delete(this.ownerId, this.id);
  }
}

module.exports.Fragment = Fragment;
