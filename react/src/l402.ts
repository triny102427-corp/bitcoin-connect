import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from 'axios';
import {requestProvider} from '@getalby/bitcoin-connect';

type L402RetryConfig = InternalAxiosRequestConfig & {
  _l402Retried?: boolean;
};

type L402Challenge = {
  macaroon: string;
  invoice: string;
};

function parseL402Challenge(header: string): L402Challenge | undefined {
  const challengeMatch = header.match(/^\s*L402\s+(.+)$/i);
  if (!challengeMatch) {
    return undefined;
  }

  const parameters = new Map<string, string>();
  const parameterPattern =
    /(?:^|[\s,])([a-z][\w-]*)\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^,\s]+))/gi;

  for (const match of challengeMatch[1].matchAll(parameterPattern)) {
    const value = match[2]
      ? match[2].replace(/\\(["\\])/g, '$1')
      : match[3];
    parameters.set(match[1].toLowerCase(), value);
  }

  const macaroon = parameters.get('macaroon');
  const invoice = parameters.get('invoice');
  if (!macaroon || !invoice) {
    return undefined;
  }

  return {macaroon, invoice};
}

/**
 * Create an Axios client that handles standard L402 payment challenges.
 *
 * When a request receives a valid L402 402 response, the connected wallet is
 * asked to pay its invoice and the original request is retried once.
 */
export function createL402AxiosClient(
  config: AxiosRequestConfig = {}
): AxiosInstance {
  const client = axios.create(config);

  client.interceptors.response.use(undefined, async (error: unknown) => {
    if (
      !axios.isAxiosError(error) ||
      error.response?.status !== 402 ||
      !error.config
    ) {
      throw error;
    }

    const requestConfig = error.config as L402RetryConfig;
    if (requestConfig._l402Retried) {
      throw error;
    }

    const challengeHeader = error.response.headers['www-authenticate'];
    if (typeof challengeHeader !== 'string') {
      throw error;
    }

    const challenge = parseL402Challenge(challengeHeader);
    if (!challenge) {
      throw error;
    }

    const provider = await requestProvider();
    const payment = await provider.sendPayment(challenge.invoice);
    if (!payment.preimage) {
      throw new Error('L402 payment completed without a payment preimage');
    }

    requestConfig._l402Retried = true;
    requestConfig.headers.set(
      'Authorization',
      `L402 ${challenge.macaroon}:${payment.preimage}`
    );

    return client.request(requestConfig);
  });

  return client;
}
