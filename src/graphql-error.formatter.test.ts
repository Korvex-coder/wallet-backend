import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { formatGraphQLError } from './graphql-error.formatter.js';

function format(error: Error) {
  const wrapped = new GraphQLError(error.message, {
    originalError: error,
    path: ['withdrawal'],
    extensions: {
      code: 'INTERNAL_SERVER_ERROR',
      stacktrace: ['Sensitive stack trace'],
    },
  });

  return formatGraphQLError(wrapped.toJSON(), wrapped);
}

void test('insufficient funds has a dedicated error code', () => {
  const result = format(new ConflictException('Insufficient available funds'));

  assert.equal(result.extensions?.code, 'INSUFFICIENT_FUNDS');
  assert.equal(result.message, 'Insufficient available funds');
});

void test('invalid input is classified correctly', () => {
  const result = format(
    new BadRequestException('Amount must be greater than zero'),
  );

  assert.equal(result.extensions?.code, 'BAD_USER_INPUT');
});

void test('missing account is classified correctly', () => {
  const result = format(new NotFoundException('Account not found'));

  assert.equal(result.extensions?.code, 'NOT_FOUND');
});

void test('generic conflicts remain conflicts', () => {
  const result = format(new ConflictException('Operation conflict'));

  assert.equal(result.extensions?.code, 'CONFLICT');
});

void test('internal errors do not expose sensitive details', () => {
  const result = format(new Error('Sensitive database connection details'));

  assert.equal(result.message, 'Internal server error');
  assert.deepEqual(result.extensions, {
    code: 'INTERNAL_SERVER_ERROR',
  });
  assert.equal(JSON.stringify(result).includes('Sensitive'), false);
});

void test('GraphQL validation errors retain their code', () => {
  const error = new GraphQLError('Unknown field', {
    extensions: {
      code: 'GRAPHQL_VALIDATION_FAILED',
    },
  });

  const result = formatGraphQLError(error.toJSON(), error);

  assert.equal(result.extensions?.code, 'GRAPHQL_VALIDATION_FAILED');
  assert.equal(result.message, 'Unknown field');
});
