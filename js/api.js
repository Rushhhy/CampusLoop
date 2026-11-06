// Fetch keeps the session cookie on same-origin requests automatically.
export async function api(url, method = 'GET', data) {
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      ...(data === undefined ? {} : { body: JSON.stringify(data) })
    });
  } catch {
    throw new Error('Cannot reach CampusLoop. Check that the Node.js server is running.');
  }
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'The request failed.');
    error.status = response.status;
    throw error;
  }
  return result;
}
