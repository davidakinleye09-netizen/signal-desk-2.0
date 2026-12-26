const TIMEFRAME_MS = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000
};

const formatPrice = value => Number(value).toLocaleString('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: value >= 100 ? 2 : value >= 1 ? 5 : 6
});

function explain(message) {
  const text = message.toLowerCase();
  if (/\b(hello|hi|hey)\b/.test(text)) {
    return 'Hi — I can summarize the selected market and timeframe, explain the dashboard indicators, or describe how the signal and position-size calculations work.';
  }
  if (/\brsi\b/.test(text)) {
    return 'RSI measures recent momentum on a 0–100 scale. This dashboard uses RSI 14; readings above 70 are often called overbought and below 30 oversold, but neither is a standalone buy or sell signal.';
  }
  if (/\batr\b/.test(text)) {
    return 'ATR (Average True Range) estimates recent volatility. The dashboard uses 1.5 ATR for its example stop distance; ATR measures movement, not direction.';
  }
  if (/\b(ema|moving average)\b/.test(text)) {
    return 'An EMA gives more weight to recent prices. The dashboard plots 20, 50, and 200-period EMAs to help describe trend context; they can lag and are not predictive by themselves.';
  }
  if (/\b(position size|risk|lot size)\b/.test(text)) {
    return 'Position size is based on the amount you choose to risk divided by the entry-to-stop distance. The calculator shows units, not broker-specific lots, contract multipliers, leverage, or fees. Verify those with your broker before trading.';
  }
  if (/\b(strategy|backtest|win rate|proven)\b/.test(text)) {
    return 'The strategy table shows historical candle-based tests with a simple ATR stop/target model. Fees are estimated, and the results do not model slippage or guarantee future performance. A “proven” label is only this app’s historical filter.';
  }
  if (/\b(stop|target|take profit)\b/.test(text)) {
    return 'The example trade plan uses a 1.5 ATR stop and a target 1.5 times that stop distance away. A WAIT signal has no confirmed plan. These are educational calculations, not personalized advice.';
  }
  return null;
}

function registerChat(io, candles, analyse) {
  io.on('connection', socket => {
    let windowStarted = Date.now();
    let requestCount = 0;

    socket.on('chatMessage', async (payload, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {};
      const message = typeof payload?.message === 'string' ? payload.message.trim().slice(0, 500) : '';
      if (!message) return reply({ error: 'Type a message first.' });

      const now = Date.now();
      if (now - windowStarted >= 60_000) {
        windowStarted = now;
        requestCount = 0;
      }
      requestCount += 1;
      if (requestCount > 12) return reply({ error: 'Please wait a moment before sending more messages.' });

      const educationalReply = explain(message);
      const asksForMarket = /\b(price|market|signal|setup|buy|sell|trend|chart|analysis|now|current|btc|gold|silver|eur|usd|jpy|cad|gbp|aud|nzd|chf)\b/i.test(message);
      if (educationalReply && !asksForMarket) return reply({ text: educationalReply });

      const symbol = typeof payload?.symbol === 'string' ? payload.symbol.slice(0, 12) : 'BTCUSDT';
      const timeframe = TIMEFRAME_MS[payload?.timeframe] ? payload.timeframe : '1h';
      try {
        const history = await candles(symbol, timeframe);
        const closed = history.filter(candle => candle.time + TIMEFRAME_MS[timeframe] <= Date.now());
        if (closed.length < 220) throw new Error('There is not enough candle history to summarize this market.');
        const result = analyse(closed, symbol.endsWith('USDT') ? 0.2 : 0.03);
        const signal = result.action === 'WAIT'
          ? `The current signal is WAIT. ${result.why}`
          : `The current signal is ${result.action}. ${result.why}`;
        let text = `${symbol} on ${timeframe}: ${signal} Latest closed price: ${formatPrice(result.price)}. Trend: ${result.trend}; RSI 14: ${result.rsi.toFixed(1)}.`;
        if (result.plan) {
          text += ` Example plan — entry ${formatPrice(result.plan.entry)}, stop ${formatPrice(result.plan.stop)}, target ${formatPrice(result.plan.tp2)}.`;
        }
        if (educationalReply) text += `\n\n${educationalReply}`;
        text += '\n\nThis is educational market analysis, not financial advice. Data can be delayed or unavailable.';
        reply({ text });
      } catch (error) {
        reply({ error: error.message || 'I could not load market data just now. Please try again.' });
      }
    });
  });
}

module.exports = { registerChat };
