const sharp = require('sharp');
const yaml = require('js-yaml');

// sharp reports AVIF files as "heif"
const IMAGE_FORMATS = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
  'image/avif': 'heif',
  'image/gif': 'gif',
};

/**
 * Checks that the bytes really match the declared type.
 * @returns {Promise<string|null>} an error message, or null if the data is valid
 */
module.exports = async function validateData(mimeType, data) {
  const type = mimeType.toLowerCase();

  if (type === 'application/json') {
    try {
      JSON.parse(data.toString('utf8'));
    } catch {
      return 'fragment data is not valid JSON';
    }
  } else if (type === 'application/yaml') {
    try {
      yaml.load(data.toString('utf8'));
    } catch {
      return 'fragment data is not valid YAML';
    }
  } else if (IMAGE_FORMATS[type]) {
    try {
      const { format } = await sharp(data).metadata();
      if (format !== IMAGE_FORMATS[type]) {
        return `fragment data is not a valid ${type} image`;
      }
    } catch {
      return `fragment data is not a valid ${type} image`;
    }
  }

  return null;
};
