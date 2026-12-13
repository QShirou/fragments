# Create a fragment that the authenticated user will update.
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
user1@email.com:password1
`Original text`

HTTP/1.1 201
[Asserts]
header "Location" matches "^http:\/\/localhost:8080\/v1\/fragments\/[A-Za-z0-9_-]+$"
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.size" == 13
[Captures]
fragment_url: header "Location"
fragment_id: jsonpath "$.fragment.id"

# Replace the fragment's data using the same media type.
PUT {{fragment_url}}
Content-Type: text/plain
[BasicAuth]
user1@email.com:password1
`Updated text`

HTTP/1.1 200
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{fragment_id}}"
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.size" == 12

# Confirm the updated bytes are persisted.
GET {{fragment_url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8
Content-Length: 12
[Asserts]
body == "Updated text"

# Clean up the fragment created by this test.
DELETE {{fragment_url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 204
