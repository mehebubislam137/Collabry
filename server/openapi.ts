export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'COLLABRY Modular Monolith API',
      version: '0.1.0-phase0',
      description:
        'Phase 0 engineering foundation contract for COLLABRY. Exposes health/integration status, OpenAPI specification, LiveKit token boundary, GitHub webhook HMAC verifier, and private media presign boundary.',
    },
    servers: [{ url: '/api/v1', description: 'API v1 base path' }],
    paths: {
      '/health': {
        get: {
          summary: 'Service health and honest external integration status',
          operationId: 'getHealth',
          responses: {
            '200': {
              description: 'Service healthy with integration configuration statuses (no secret values exposed).',
            },
          },
        },
      },
      '/openapi.json': {
        get: {
          summary: 'OpenAPI 3.1.0 machine-readable specification',
          operationId: 'getOpenApiSpec',
          responses: {
            '200': {
              description: 'OpenAPI JSON document.',
            },
          },
        },
      },
      '/calls/token': {
        post: {
          summary: 'Issue LiveKit media room token (Domain 10 boundary)',
          operationId: 'issueCallToken',
          responses: {
            '200': { description: 'Token payload or honest REQUIRES_CONFIGURATION descriptor.' },
            '400': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/storage/presign': {
        post: {
          summary: 'Validate upload file signature and request private R2 presigned upload (Domain 17 boundary)',
          operationId: 'requestPrivateUploadPresign',
          responses: {
            '200': { description: 'Short-lived presigned upload descriptor (when R2 configured).' },
            '400': { $ref: '#/components/responses/ErrorResponse' },
            '503': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/integrations/github/webhook': {
        post: {
          summary: 'Verify and ingest GitHub App webhook with HMAC-SHA256 and replay protection (Domain 22 boundary)',
          operationId: 'ingestGitHubWebhook',
          responses: {
            '202': { description: 'Webhook accepted.' },
            '401': { $ref: '#/components/responses/ErrorResponse' },
            '409': { $ref: '#/components/responses/ErrorResponse' },
            '503': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
    },
    components: {
      schemas: {
        ApiError: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                requestId: { type: 'string' },
              },
            },
          },
        },
      },
      responses: {
        ErrorResponse: {
          description: 'Consistent non-leaking API error envelope',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApiError' },
            },
          },
        },
      },
    },
  };
}
