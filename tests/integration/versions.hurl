POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
user1@email.com:password1
`v1 data`

HTTP/1.1 201
[Captures]
url: header "Location"

PUT {{url}}
Content-Type: text/plain
[BasicAuth]
user1@email.com:password1
`v2 data`

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.version" == 2

GET {{url}}/versions
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
jsonpath "$.versions" count == 2
jsonpath "$.versions[0].version" == 1
jsonpath "$.versions[1].current" == true

GET {{url}}/versions/1
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
body == "v1 data"

POST {{url}}/versions/1/restore
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.version" == 3

GET {{url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 200
[Asserts]
body == "v1 data"

GET {{url}}/versions/9
[BasicAuth]
user1@email.com:password1

HTTP/1.1 404

DELETE {{url}}
[BasicAuth]
user1@email.com:password1

HTTP/1.1 204

GET {{url}}/versions
[BasicAuth]
user1@email.com:password1

HTTP/1.1 404
