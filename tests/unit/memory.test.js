// Import writeFragment from its module
const {
  writeFragment,
  readFragment,
  writeFragmentData,
  readFragmentData,
  listFragments,
  deleteFragment,
} = require('../../src/model/data/memory/index.js');

describe('fragment database memory calls', () => {
  test('write fragment meta data to memory db', async () => {
    const fragment = { ownerId: 'user1', id: 'frag123' };

    const result = await writeFragment(fragment);

    expect(result).toEqual(undefined);
  });

  test('read fragment meta data from memory db', async () => {
    const fragment = { ownerId: 'user1', id: 'frag123' };
    await writeFragment(fragment);

    const result = await readFragment('user1', 'frag123');

    expect(result).toEqual(fragment);
  });

  test('write fragment data to memory db', async () => {
    const buffer = Buffer.from([1, 2, 3]);
    const ownerId = 'user1';
    const id = 'frag123';

    const result = await writeFragmentData(ownerId, id, buffer);

    expect(result).toEqual(undefined);
  });

  test('read fragment data from memory db', async () => {
    const buffer = Buffer.from([1, 2, 3]);
    const ownerId = 'user1';
    const id = 'frag123';

    await writeFragmentData(ownerId, id, buffer);
    const result = await readFragmentData(ownerId, id);

    expect(result).toEqual(buffer);
  });

  test('list fragments for a user', async () => {
    const fragment1 = { ownerId: 'user1', id: 'frag123' };
    const fragment2 = { ownerId: 'user1', id: 'frag456' };
    await writeFragment(fragment1);
    await writeFragment(fragment2);

    const result = await listFragments('user1');

    expect(result).toEqual(['frag123', 'frag456']);
  });

  test('delete Fragment to remove fragment', async () => {
    const fragment = { ownerId: 'user1', id: 'frag123' };
    await writeFragment(fragment);

    await deleteFragment('user1', 'frag123');
    const result = await readFragment('user1', 'frag123');
    expect(result).toEqual(undefined);
  });
});
