# Integration test for bad route
GET http://localhost:8080/bad-route

# Should return 404 response
HTTP/1.1 404
