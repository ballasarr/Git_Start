import { describeError, errorFromResponse, isModelUnavailable, isUnsupportedParameter, OpenAIError } from '../errors';

describe('errorFromResponse', () => {
  it('extracts the OpenAI error envelope', () => {
    const e = errorFromResponse(
      404,
      JSON.stringify({ error: { message: 'The model `foo` does not exist', type: 'invalid_request_error', code: 'model_not_found', param: 'model' } }),
    );
    expect(e).toMatchObject({ status: 404, code: 'model_not_found', type: 'invalid_request_error', param: 'model' });
    expect(e.message).toBe('The model `foo` does not exist');
  });

  it('keeps raw text when the body is not JSON', () => {
    expect(errorFromResponse(502, '<html>Bad gateway</html>').message).toBe('<html>Bad gateway</html>');
    expect(errorFromResponse(500, '').message).toBe('HTTP 500');
  });
});

describe('isModelUnavailable', () => {
  it.each([
    [new OpenAIError('x', { status: 404 }), true],
    [new OpenAIError('x', { status: 400, code: 'model_not_found' }), true],
    [new OpenAIError('Invalid model for this endpoint', { status: 400, param: 'model' }), true],
    [new OpenAIError('This model has been deprecated', { status: 400 }), true],
    [new OpenAIError('You do not have access to model gpt-x', { status: 403 }), true],
    [new OpenAIError('Incorrect API key', { status: 401 }), false],
    [new OpenAIError('Rate limit', { status: 429 }), false],
    [new OpenAIError('Audio file is too short', { status: 400, param: 'file' }), false],
    [new Error('random'), false],
  ])('%p -> %p', (error, expected) => {
    expect(isModelUnavailable(error)).toBe(expected);
  });
});

describe('isUnsupportedParameter', () => {
  it('detects a rejected optional parameter but not a rejected model', () => {
    expect(isUnsupportedParameter(new OpenAIError("Unsupported parameter: 'prompt'", { status: 400, param: 'prompt' }))).toBe(true);
    expect(isUnsupportedParameter(new OpenAIError('x', { status: 400, code: 'unsupported_value' }))).toBe(true);
    expect(isUnsupportedParameter(new OpenAIError('not supported', { status: 400, param: 'model' }))).toBe(false);
    expect(isUnsupportedParameter(new OpenAIError('Unsupported', { status: 500 }))).toBe(false);
  });
});

describe('describeError', () => {
  it('gives actionable messages without leaking secrets', () => {
    expect(describeError(new OpenAIError('x', { status: 401 }))).toMatch(/key was rejected/);
    expect(describeError(new OpenAIError('timeout', { status: 0 }))).toBe('Network error: timeout');
    expect(describeError(new Error('plain'))).toBe('plain');
    expect(describeError('str')).toBe('str');
  });
});
