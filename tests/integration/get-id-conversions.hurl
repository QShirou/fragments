# 1. Create a Markdown fragment
POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
user1@email.com:password1
`# Hello`

HTTP/1.1 201
[Captures]
url: header "Location"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "text/markdown"
jsonpath "$.fragment.size" == 7

# 2. Convert it to HTML
GET {{url}}
Accept: text/html
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
header "Content-Type" startsWith "text/html"
header "Vary" contains "Accept"
body contains "<h1>Hello</h1>"

# 3. Stored metadata is unchanged after the conversion
GET {{url}}/metadata
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "text/markdown"
jsonpath "$.fragment.size" == 7
jsonpath "$.fragment.updated" == {{updated}}

# 4. The original data is still intact
GET {{url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
header "Content-Type" startsWith "text/markdown"
body == "# Hello"

# 5. An impossible conversion returns 406
GET {{url}}
Accept: image/png
[BasicAuth]
user1@email.com:password1

HTTP/1.1 406
[Asserts]
header "Vary" contains "Accept"
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 406

# 6. Clean up
DELETE {{url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 204

# 7. The deleted fragment is gone
GET {{url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 404
