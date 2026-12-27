# UnAuth API

Authentication API and MCP server built on Nitro v3.

## Quick start

1. Start the target and select its environment.
2. Run `RESTful API` or `MCP` from Collections.

| Environment | Start with                     | `base_url`                                    |
| ----------- | ------------------------------ | --------------------------------------------- |
| Development | `bun run dev`                  | `http://localhost:3000`                       |
| Stage       | `docker compose up -d --build` | `http://localhost:2210`                       |
| Production  | Cloud Docker deployment        | Placeholder in Git; never commit the real URL |

## Before running logins

- The user service at `NITRO_API_URL` must be reachable. `Create Anonymous Session` and `Register User` create real users in it.
- Set `test_phone` and `test_otp` locally to the target's `NITRO_TEST_PHONE` and `NITRO_TEST_OTP`. Any other number can receive a real SMS.
- The OTP and registration requests are skipped while `test_phone` is empty. `Log In With Google` is skipped while `google_code` is empty.
- Wait 30 seconds between runs with the same phone, or `Request OTP` returns 429.

## What is here

| Item                   | Purpose                                                     |
| ---------------------- | ----------------------------------------------------------- |
| Collection RESTful API | Runnable HTTP requests, tests, and response examples        |
| Collection MCP         | Native MCP requests against `/mcp`                          |
| Spec RESTful API       | OpenAPI contract for the HTTP routes                        |
| Mock RESTful API       | Local stand-in for the HTTP API, generated from the spec    |
| Dataset OTP Validation | Rejected inputs for `Request OTP`; no row can send an SMS   |
| Toolset MCP            | Tool names, descriptions, and schemas with static responses |

## Run the OTP validation cases

```bash
postman collection run "./postman/collections/RESTful API" \
  -i "Request OTP" \
  --environment "./postman/environments/Stage.environment.yaml" \
  --iteration-data-dataset "./postman/datasets/otp-validation/otp-validation.dataset.yaml" \
  --iteration-data-view "All Cases"
```

## Run without the app

```bash
postman mock run "./postman/mocks/restful-api"
```

The mock listens on `http://localhost:4500`. Send `x-mock-response-code: 401` to get a documented error response.