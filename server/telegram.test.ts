import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeTelegramHtml,
  formatBookingTelegramMessage,
  sendBookingToTelegram,
  type TelegramBookingInput,
} from './telegram';

const sampleBooking: TelegramBookingInput = {
  code: 'K-1042',
  date: '2026-12-21',
  dateLabel: 'Пн, 21 груд',
  time: '15:00',
  masterName: 'Дмитро Коваленко',
  serviceNames: ['Чоловіча стрижка', 'Борода & контур'],
  totalPriceUah: 1300,
  totalDurationMin: 90,
  clientName: 'Олексій <admin>',
  clientContact: '@oleksii_k',
  notes: 'Без поспіху <script>alert(1)</script> & коротко',
};

test('escapeTelegramHtml escapes &, < and > properly', () => {
  assert.equal(escapeTelegramHtml('a & b < c > d'), 'a &amp; b &lt; c &gt; d');
});

test('formatBookingTelegramMessage builds readable HTML and escapes user input', () => {
  const html = formatBookingTelegramMessage(sampleBooking);

  assert.ok(html.includes('<b>Новий запис у КАНТ · #K-1042</b>'));
  assert.ok(html.includes('<b>Дата:</b> Пн, 21 груд'));
  assert.ok(html.includes('<b>Час:</b> 15:00'));
  assert.ok(html.includes('<b>Майстер:</b> Дмитро Коваленко'));
  assert.ok(html.includes('• Чоловіча стрижка'));
  assert.ok(html.includes('• Борода &amp; контур'));
  assert.ok(html.includes('<b>Сума:</b> 1300 ₴'));
  assert.ok(html.includes('<b>Тривалість:</b> 90 хв'));
  assert.ok(html.includes('<b>Клієнт:</b> Олексій &lt;admin&gt;'));
  assert.ok(html.includes('<b>Контакт:</b> @oleksii_k'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; коротко'));
  assert.ok(!html.includes('<script>'));
});

test('formatBookingTelegramMessage omits notes line when empty', () => {
  const html = formatBookingTelegramMessage({
    ...sampleBooking,
    notes: '   ',
  });
  assert.ok(!html.includes('Нотатки:'));
});

test('sendBookingToTelegram returns sent: false without throwing when env vars missing', async () => {
  const prevToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevChatId = process.env.TELEGRAM_CHAT_ID;
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;

  try {
    const result = await sendBookingToTelegram(sampleBooking);
    assert.equal(result.sent, false);
    if (!result.sent) {
      assert.ok(result.error.includes('TELEGRAM_BOT_TOKEN'));
    }
  } finally {
    if (prevToken !== undefined) process.env.TELEGRAM_BOT_TOKEN = prevToken;
    if (prevChatId !== undefined) process.env.TELEGRAM_CHAT_ID = prevChatId;
  }
});

test('sendBookingToTelegram sends HTML message and handles API errors safely', async () => {
  const prevToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevChatId = process.env.TELEGRAM_CHAT_ID;
  const fakeToken = '123456:ABCDEF_fake_token';
  process.env.TELEGRAM_BOT_TOKEN = fakeToken;
  process.env.TELEGRAM_CHAT_ID = '-1001234567890';

  try {
    let capturedUrl = '';
    let capturedBody = '';
    const okResult = await sendBookingToTelegram(sampleBooking, {
      fetchImpl: async (url, init) => {
        capturedUrl = String(url);
        capturedBody = String(init?.body ?? '');
        return new Response(JSON.stringify({ ok: true, result: { message_id: 77 } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });

    assert.deepEqual(okResult, { sent: true, messageId: 77 });
    assert.equal(capturedUrl, `https://api.telegram.org/bot${fakeToken}/sendMessage`);
    const parsed = JSON.parse(capturedBody);
    assert.equal(parsed.parse_mode, 'HTML');
    assert.equal(parsed.chat_id, '-1001234567890');
    assert.ok(parsed.text.includes('#K-1042'));

    const errResult = await sendBookingToTelegram(sampleBooking, {
      fetchImpl: async () => {
        throw new Error(`network down for ${fakeToken}`);
      },
    });
    assert.equal(errResult.sent, false);
    if (!errResult.sent) {
      assert.ok(!errResult.error.includes(fakeToken));
      assert.ok(errResult.error.includes('[REDACTED]'));
    }
  } finally {
    if (prevToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = prevToken;
    if (prevChatId === undefined) delete process.env.TELEGRAM_CHAT_ID;
    else process.env.TELEGRAM_CHAT_ID = prevChatId;
  }
});

test('sendBookingToTelegram aborts cleanly on timeout', async () => {
  const prevToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevChatId = process.env.TELEGRAM_CHAT_ID;
  process.env.TELEGRAM_BOT_TOKEN = '123456:ABCDEF_timeout_token';
  process.env.TELEGRAM_CHAT_ID = '99999';

  try {
    const result = await sendBookingToTelegram(sampleBooking, {
      timeoutMs: 25,
      fetchImpl: async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        }),
    });

    assert.equal(result.sent, false);
    if (!result.sent) {
      assert.ok(result.error.includes('Таймаут'));
    }
  } finally {
    if (prevToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = prevToken;
    if (prevChatId === undefined) delete process.env.TELEGRAM_CHAT_ID;
    else process.env.TELEGRAM_CHAT_ID = prevChatId;
  }
});
