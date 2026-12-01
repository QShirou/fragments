const s3Client = require('../../src/model/data/aws/s3Client');
const ddbDocClient = require('../../src/model/data/aws/ddbDocClient');
const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { deleteFragment } = require('../../src/model/data/aws');

describe('fragment database AWS calls', () => {
  beforeEach(() => {
    process.env.AWS_S3_BUCKET_NAME = 'fragments-test';
    process.env.AWS_DYNAMODB_TABLE_NAME = 'fragments-test';
    jest.restoreAllMocks();
  });

  test('deletes fragment data from S3 and metadata from the database', async () => {
    const s3Send = jest.spyOn(s3Client, 'send').mockResolvedValue({});
    const ddbSend = jest.spyOn(ddbDocClient, 'send').mockResolvedValue({});

    await deleteFragment('user1', 'frag123');

    expect(s3Send).toHaveBeenCalledTimes(1);
    expect(s3Send.mock.calls[0][0]).toBeInstanceOf(DeleteObjectCommand);
    expect(s3Send.mock.calls[0][0].input).toEqual({
      Bucket: 'fragments-test',
      Key: 'user1/frag123',
    });
    expect(ddbSend).toHaveBeenCalledTimes(1);
    expect(ddbSend.mock.calls[0][0]).toBeInstanceOf(DeleteCommand);
    expect(ddbSend.mock.calls[0][0].input).toEqual({
      TableName: 'fragments-test',
      Key: { ownerId: 'user1', id: 'frag123' },
    });
  });

  test('does not delete metadata if deleting fragment data from S3 fails', async () => {
    jest.spyOn(s3Client, 'send').mockRejectedValue(new Error('S3 unavailable'));
    const ddbSend = jest.spyOn(ddbDocClient, 'send').mockResolvedValue({});

    await expect(deleteFragment('user2', 'frag456')).rejects.toThrow(
      'unable to delete fragment data'
    );
    expect(ddbSend).not.toHaveBeenCalled();
  });
});
