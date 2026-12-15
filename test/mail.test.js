import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendVerification } from '../src/mail.js';

test('mock email delivery logs a verification link without SMTP', async () => {
  const messages = [];
  const originalInfo = console.info;
  console.info = message => messages.push(message);

  try {
    const result = await sendVerification('patient@example.test', 'a'.repeat(64), {
      frontendUrl: 'https://example.test',
      mailMode: 'mock'
    });

    assert.match(messages[0], /^\[mock email\] Verification link for patient@example\.test:/);
    assert.equal(result.previewUrl, `https://example.test/verify-email#token=${'a'.repeat(64)}`);
  } finally {
    console.info = originalInfo;
  }
});
