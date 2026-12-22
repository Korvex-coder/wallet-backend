import { unwrapResolverError } from '@apollo/server/errors';
import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { GraphQLFormattedError } from 'graphql';

const logger = new Logger('GraphQLError');

export function formatGraphQLError(
  formattedError: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const originalError = unwrapResolverError(error);

  const response = {
    locations: formattedError.locations,
    path: formattedError.path,
  };

  if (originalError instanceof BadRequestException) {
    return {
      ...response,
      message: originalError.message,
      extensions: { code: 'BAD_USER_INPUT' },
    };
  }

  if (originalError instanceof NotFoundException) {
    return {
      ...response,
      message: originalError.message,
      extensions: { code: 'NOT_FOUND' },
    };
  }

  if (originalError instanceof ConflictException) {
    const code =
      originalError.message === 'Insufficient available funds'
        ? 'INSUFFICIENT_FUNDS'
        : 'CONFLICT';

    return {
      ...response,
      message: originalError.message,
      extensions: { code },
    };
  }

  const code = formattedError.extensions?.code;

  if (
    code === 'GRAPHQL_PARSE_FAILED' ||
    code === 'GRAPHQL_VALIDATION_FAILED' ||
    code === 'BAD_USER_INPUT' ||
    code === 'OPERATION_RESOLUTION_FAILURE'
  ) {
    return {
      ...response,
      message: formattedError.message,
      extensions: { code },
    };
  }

  if (originalError instanceof Error) {
    logger.error(originalError.message, originalError.stack);
  } else {
    logger.error('Unknown GraphQL error');
  }

  return {
    ...response,
    message: 'Internal server error',
    extensions: { code: 'INTERNAL_SERVER_ERROR' },
  };
}
