# Fragments Microservice

Fragments is a Node.js/Express microservice for storing and managing small, user-owned pieces of data called **fragments**. It exposes a versioned HTTP REST API so client applications can create, list, retrieve, inspect, and delete fragments. Fragment content is stored as raw bytes, while metadata—such as the fragment ID, owner, content type, size, and timestamps—is stored separately.

The service is built for AWS: Amazon Cognito verifies user JWTs, DynamoDB stores fragment metadata, and Amazon S3 stores fragment data. The application is packaged with Docker and can be run locally with Docker Compose using local AWS-compatible services. The repository also includes a GitHub Actions release workflow that builds and publishes the container image to Amazon ECR for AWS deployment.

## Features

- Versioned API endpoints under `/v1` with an unauthenticated health check at `/`.
- Authenticated, owner-scoped fragment operations. Cognito bearer tokens are used for production authentication; HTTP Basic authentication is available for non-production development and testing.
- Fragment metadata stored in DynamoDB and original data stored in S3.
- Supported request content types: `text/plain`, `text/markdown`, `text/html`, `text/csv`, and `application/json`.
- Content negotiation on fragment retrieval. Markdown can be converted to HTML when requested; otherwise, supported fragment data is returned in its original format. Conversions are generated for the response and do not replace the stored data.
- Docker image build and local multi-service development setup.

> **Implementation note:** This README describes the functionality currently present in this repository. The current API includes create, list, retrieve, metadata, and delete operations. Image formats and fragment updates described in broader project specifications are not currently implemented here.

## API at a glance

All `/v1/fragments` endpoints require authentication.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/v1/fragments` | Create a fragment by sending its raw data and `Content-Type`. |
| `GET` | `/v1/fragments` | List the authenticated user's fragment IDs. Use `?expand=1` to include metadata. |
| `GET` | `/v1/fragments/:id` | Retrieve fragment data. The `Accept` header can request Markdown as HTML. |
| `GET` | `/v1/fragments/:id/metadata` | Retrieve a fragment's metadata. |
| `DELETE` | `/v1/fragments/:id` | Delete a fragment and its stored data. |
| `GET` | `/` | Check service health; no authentication required. |

## Run locally with Docker Compose

Docker Compose starts the Fragments API, DynamoDB Local, and MiniStack (used locally for S3).

1. Start the services:

   ```sh
   docker compose up --build -d
   ```

2. Create the local S3 bucket and DynamoDB table. Run this from the repository root; the script expects the Compose services to be running and the AWS CLI to be installed:

   ```sh
   sh scripts/local-aws-setup.sh
   ```

3. Check that the API is responding:

   ```sh
   curl http://localhost:8080/
   ```

The API is available at `http://localhost:8080`. In this Compose setup, non-production HTTP Basic authentication is configured with the repository's `tests/.htpasswd` file. To stop the local services, run `docker compose down`.

## Development commands

Use Node.js 22 or later and npm for local development and tests.

```sh
npm ci
npm start
```

The server requires environment configuration for authentication and AWS storage. For local development, Docker Compose provides the local AWS-compatible endpoints and environment settings.

```sh
npm test                 # Unit tests
npm run test:integration # Hurl integration tests
npm run coverage         # Unit-test coverage report
npm run lint             # ESLint checks
```

## AWS deployment

The service integrates with:

- **Amazon Cognito** for bearer-token/JWT verification.
- **Amazon DynamoDB** for per-user fragment metadata.
- **Amazon S3** for fragment bytes.
- **Amazon ECR** as the container image registry used by the GitHub Actions release workflow. The container can be run as an AWS-hosted service, such as on EC2.

AWS resource names and authentication settings are supplied through environment variables; credentials should be provided securely through the deployment environment, not committed to the repository.
