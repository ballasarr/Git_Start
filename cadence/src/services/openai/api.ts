/**
 * Thin network layer over the OpenAI REST API (React Native fetch). Personal-use app: the key
 * comes from secure storage on this device and requests go straight to api.openai.com.
 */
import { errorFromResponse, OpenAIError } from './errors';
import { parseTranscription, transcriptionFields, type Transcript, type TranscriptionRequest } from './transcription';

const BASE_URL = 'https://api.openai.com/v1';

async function request(path: string, apiKey: string, init: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${apiKey}`, ...(init.headers ?? {}) },
    });
  } catch (error) {
    throw new OpenAIError(error instanceof Error ? error.message : String(error), { status: 0 });
  }
  const text = await response.text();
  if (!response.ok) throw errorFromResponse(response.status, text);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new OpenAIError('Response was not valid JSON', { status: response.status });
  }
}

/** Model ids this key can use (GET /v1/models). Also a cheap way to validate a key. */
export async function listModels(apiKey: string): Promise<string[]> {
  const body = (await request('/models', apiKey, { method: 'GET' })) as { data?: { id?: unknown }[] };
  return (body.data ?? []).map((m) => m.id).filter((id): id is string => typeof id === 'string');
}

/** Uploads a local audio file (file:// URI) for transcription. */
export async function transcribeFile(
  apiKey: string,
  fileUri: string,
  req: TranscriptionRequest,
): Promise<Transcript> {
  const form = new FormData();
  for (const [key, value] of transcriptionFields(req)) form.append(key, value);
  const name = fileUri.split('/').pop() || 'answer.m4a';
  // React Native's FormData accepts a { uri, name, type } descriptor for local files.
  form.append('file', { uri: fileUri, name, type: mimeTypeFor(name) } as unknown as Blob);
  const body = await request('/audio/transcriptions', apiKey, { method: 'POST', body: form });
  return parseTranscription(req.model, body);
}

function mimeTypeFor(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'm4a':
    case 'mp4':
      return 'audio/mp4';
    case 'wav':
      return 'audio/wav';
    case 'mp3':
      return 'audio/mpeg';
    case 'webm':
      return 'audio/webm';
    case 'aac':
      return 'audio/aac';
    default:
      return 'application/octet-stream';
  }
}
