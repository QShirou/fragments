const s3Client = require('../../src/model/data/aws/s3Client');
const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
const {
  writeFragment,
  readFragment,
  deleteFragment,
} = require('../../src/model/data/aws');

describe('fragment database AWS calls', () => {
  beforeEach(() => {
    process.env.AWS_S3_BUCKET_NAME = 'fragments-test';
    jest.restoreAllMocks();
  });

  test('deletes fragment data from S3 and metadata from the database', async () => {
    const fragment = { ownerId: 'user1', id: 'frag123' };
    const send = jest.spyOn(s3Client, 'send').mockResolvedValue({});
    await writeFragment(fragment);

    await deleteFragment(fragment.ownerId, fragment.id);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(DeleteObjectCommand);
    expect(send.mock.calls[0][0].input).toEqual({
      Bucket: 'fragments-test',
      Key: 'user1/frag123',
    });
    await expect(readFragment(fragment.ownerId, fragment.id)).resolves.toBeUndefined();
  });

  test('retains metadata if deleting fragment data from S3 fails', async () => {
    const fragment = { ownerId: 'user2', id: 'frag456' };
    jest.spyOn(s3Client, 'send').mockRejectedValue(new Error('S3 unavailable'));
    await writeFragment(fragment);

    await expect(deleteFragment(fragment.ownerId, fragment.id)).rejects.toThrow(
      'unable to delete fragment data'
    );
    await expect(readFragment(fragment.ownerId, fragment.id)).resolves.toEqual(fragment);
  });
});
