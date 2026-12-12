const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const host = local ? 'http://127.0.0.1:54301' : 'https://kdworks-notes.kevin.workers.dev';

export async function notesRequest(path: string, options?: RequestInit) {
  const response = await fetch(host + path, options);
  if (!response.ok) throw new Error('Notes request failed: ' + response.status);
  return response;
}
