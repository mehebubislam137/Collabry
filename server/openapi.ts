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
      '/auth/delivery-status': {
        get: {
          summary: 'Check email (SMTP/Resend) and SMS (Twilio) OTP delivery readiness (zero secrets exposed)',
          operationId: 'getAuthDeliveryStatus',
          responses: {
            '200': {
              description: 'Configured status and active provider names for email and SMS OTP delivery.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/OtpDeliveryStatus' },
                },
              },
            },
          },
        },
      },
      '/auth/otp/request': {
        post: {
          summary: 'Dispatch a 6-digit verification OTP to the user email inbox or mobile phone (never returned in HTTP response)',
          operationId: 'requestSignupOtp',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OtpRequestInput' },
              },
            },
          },
          responses: {
            '200': {
              description: 'OTP dispatched via configured email or SMS provider.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/OtpRequestResponse' },
                },
              },
            },
            '400': { $ref: '#/components/responses/ErrorResponse' },
            '409': { $ref: '#/components/responses/ErrorResponse' },
            '429': { $ref: '#/components/responses/ErrorResponse' },
            '502': { $ref: '#/components/responses/ErrorResponse' },
            '503': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/auth/otp/verify': {
        post: {
          summary: 'Verify a 6-digit OTP and issue a short-lived single-use verification ticket',
          operationId: 'verifySignupOtp',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OtpVerifyInput' },
              },
            },
          },
          responses: {
            '200': {
              description: 'OTP verified; single-use registration ticket issued.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/OtpVerifyResponse' },
                },
              },
            },
            '400': { $ref: '#/components/responses/ErrorResponse' },
            '429': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/auth/register': {
        post: {
          summary: 'Complete first-time password creation using a verified OTP ticket',
          operationId: 'completeRegistration',
          responses: {
            '201': { description: 'Account created and Bearer session token issued.' },
            '400': { $ref: '#/components/responses/ErrorResponse' },
            '409': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/auth/login': {
        post: {
          summary: 'Sign in with verified email or mobile number and password',
          operationId: 'loginWithPassword',
          responses: {
            '200': { description: 'Authenticated session token and public user payload.' },
            '400': { $ref: '#/components/responses/ErrorResponse' },
            '401': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/auth/me': {
        get: {
          summary: 'Verify active Bearer session token',
          operationId: 'getCurrentAuthUser',
          responses: {
            '200': { description: 'Active authenticated user.' },
            '401': { $ref: '#/components/responses/ErrorResponse' },
          },
        },
      },
      '/auth/logout': {
        post: {
          summary: 'Revoke active Bearer session token',
          operationId: 'logoutSession',
          responses: {
            '200': { description: 'Session revoked.' },
          },
        },
      },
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
        OtpDeliveryStatus: {
          type: 'object',
          required: ['emailConfigured', 'emailProvider', 'smsConfigured', 'smsProvider'],
          properties: {
            emailConfigured: { type: 'boolean' },
            emailProvider: { type: ['string', 'null'], enum: ['SMTP', 'RESEND', null] },
            smsConfigured: { type: 'boolean' },
            smsProvider: { type: ['string', 'null'], enum: ['TWILIO', null] },
          },
        },
        OtpRequestInput: {
          type: 'object',
          required: ['identifier'],
          properties: {
            identifier: {
              type: 'string',
              minLength: 3,
              maxLength: 254,
              description: 'Email address or 10-15 digit mobile number (E.164 recommended for SMS).',
            },
          },
        },
        OtpRequestResponse: {
          type: 'object',
          required: [
            'identifier',
            'displayIdentifier',
            'channel',
            'expiresInSeconds',
            'cooldownSeconds',
            'deliveryProvider',
            'message',
          ],
          properties: {
            identifier: { type: 'string' },
            displayIdentifier: { type: 'string' },
            channel: { type: 'string', enum: ['EMAIL', 'PHONE'] },
            expiresInSeconds: { type: 'integer' },
            cooldownSeconds: { type: 'integer' },
            deliveryProvider: { type: 'string' },
            message: { type: 'string' },
          },
        },
        OtpVerifyInput: {
          type: 'object',
          required: ['identifier', 'code'],
          properties: {
            identifier: { type: 'string', minLength: 3, maxLength: 254 },
            code: { type: 'string', pattern: '^[0-9]{6}$' },
          },
        },
        OtpVerifyResponse: {
          type: 'object',
          required: ['verificationToken', 'identifier', 'displayIdentifier', 'channel'],
          properties: {
            verificationToken: { type: 'string' },
            identifier: { type: 'string' },
            displayIdentifier: { type: 'string' },
            channel: { type: 'string', enum: ['EMAIL', 'PHONE'] },
          },
        },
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
