// Deep links such as /dashboard have no file in S3. Serve index.html and let React Router
// pick the page. Custom error responses would do this for the whole distribution and would
// also hide the API's 404 responses.
function handler(event) {
  var request = event.request;
  var lastSegment = request.uri.split('/').pop();
  if (lastSegment.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}
