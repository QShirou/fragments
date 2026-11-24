# tests/integration/post-fragements-unauthenticated.hurl
# Unauthenticated POST to /v1/fragments
POST http://localhost:8080/v1/fragments
# We're sending a plain text fragment
Content-Type: text/plain

# Give an incorrect username and password
[BasicAuth]
user67@gmail.com:password67

# Body of the request goes in ```...``` when it's a string
`This is a fragment!`

# We expect to get back an HTTP 401 Unauthorized
HTTP/1.1 401
