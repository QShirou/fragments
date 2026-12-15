# Fragments Microservice

Fragments is a Node.js/Express microservice for storing and managing small, user-owned pieces of data called **fragments**. It exposes a versioned HTTP REST API so client applications can create, list, retrieve, inspect, update, restore, and delete fragments. Fragment content is stored as raw bytes, while metadata—such as the fragment ID, owner, content type, size, timestamps, and version—is stored separately.

The service is built for AWS: Amazon Cognito verifies user JWTs, DynamoDB stores fragment metadata, and Amazon S3 stores fragment data and archived versions. The application is packaged with Docker and can be run locally with Docker Compose using local AWS-compatible services. The repository also includes a GitHub Actions release workflow that builds and publishes the container image to Amazon ECR for AWS deployment.

## Features

- Versioned API endpoints under `/v1`, with an unauthenticated health check at `/`.
- Authenticated, owner-scoped fragment operations. Cognito bearer tokens are used for production authentication; HTTP Basic authentication is available for non-production development and testing.
- Fragment metadata stored in DynamoDB and original data stored in S3.
- Supported text and structured content types: `text/plain`, `text/markdown`, `text/html`, `text/csv`, `application/json`, and `application/yaml`.
- Supported image formats: `image/png`, `image/jpeg`, `image/webp`, `image/avif`, and `image/gif`.
- Content negotiation on fragment retrieval. Text and image fragments can be converted to compatible output formats when requested; otherwise, fragment data is returned in its original format. Generated conversions do not replace the stored data.
- Fragment updates with `PUT`, including validation that the body matches the existing fragment type and is valid for structured or image formats.
- Automatic version history for successful updates. Previous fragment data can be listed and retrieved, and an older version can be restored as a new current version.
- Docker image build and local multi-service development setup.

## API at a glance

All `/v1/fragments` endpoints require authentication.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/v1/fragments` | Create a fragment by sending its raw data and `Content-Type`. |
| `GET` | `/v1/fragments` | List the authenticated user's fragment IDs. Use `?expand=1` to include metadata. |
| `GET` | `/v1/fragments/:id` | Retrieve the current fragment data. The `Accept` header can request a supported conversion. |
| `GET` | `/v1/fragments/:id/metadata` | Retrieve a fragment's metadata. |
| `PUT` | `/v1/fragments/:id` | Replace the fragment data with a non-empty body whose `Content-Type` matches the stored fragment type. Successful changes archive the previous data and increment the fragment version. |
| `DELETE` | `/v1/fragments/:id` | Delete a fragment, its stored data, and its archived versions. |
| `GET` | `/v1/fragments/:id/versions` | List the current and archived fragment versions. |
| `GET` | `/v1/fragments/:id/versions/:version` | Retrieve a specific archived or current version's raw data. |
| `POST` | `/v1/fragments/:id/versions/:version/restore` | Restore an older version by creating a new current version containing that data. |
| `GET` | `/` | Check service health; no authentication required. |

Fragment bodies are limited to 5 MB. Updates must use the same media type as the original fragment and preserve the existing metadata type. The service keeps up to 10 archived versions by default; set `MAX_FRAGMENT_VERSIONS` to change the configured retention limit.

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
- **Amazon S3** for fragment bytes and archived versions.
- **Amazon ECR** as the container image registry used by the GitHub Actions release workflow. The container can be run as an AWS-hosted service, such as on EC2.

AWS resource names, authentication settings, and `MAX_FRAGMENT_VERSIONS` are supplied through environment variables; credentials should be provided securely through the deployment environment, not committed to the repository.
