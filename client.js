window.__ModuleLoader__.load({
  id: 'dsh-deepseek-balance',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    /** Locale namespace of this bundle; every visible string lives here. */
    const NS = 'deepseekBalance'
    const STYLE_ID = 'dsh-deepseek-balance-style'
    const BASE = '/dsh-deepseek-balance'
    /** Re-read the balance while the section stays open. */
    const POLL_MS = 60_000
    /** Below this amount the card shows the "running low" tone. */
    const LOW_BALANCE = 2

    const MESSAGES = {
      ru: {
        'nav': 'Баланс',
        'title': 'Баланс DeepSeek',
        'subtitle': 'Ответы модели списываются с баланса аккаунта DeepSeek.',
        'loading': 'Загружаю баланс…',
        'refreshing': 'Обновляю…',
        'refresh': 'Обновить',
        'retryAction': 'Повторить',
        'topUp': 'Пополнить баланс',
        'usage': 'Статистика и расход',
        'openSite': 'Открыть сайт DeepSeek',
        'balanceLabel': 'Текущий баланс',
        'updated': 'Обновлено {time}',
        'available': 'Можно тратить',
        'unavailable': 'Недоступен для оплаты',
        'low': 'Баланс заканчивается',
        'topped': 'Пополнено {amount}',
        'granted': 'Бонусы {amount}',
        'signedOut': 'Аккаунт DeepSeek не подключён в харнессе.',
        'signedOutHint': 'Войдите на platform.deepseek.com, пополните баланс — аккаунт уже используется для ответов.',
        'unauthorized': 'Ключ доступа DeepSeek отклонён (401).',
        'unauthorizedHint': 'Войдите на platform.deepseek.com и пополните баланс, либо перепривяжите аккаунт в настройках моделей.',
        'forbidden': 'Баланс доступен только из интерфейса харнесса.',
        'network': 'Не удалось связаться с DeepSeek.',
        'timeout': 'DeepSeek не ответил вовремя.',
        'upstream': 'DeepSeek вернул ошибку {status}.',
        'protocol': 'DeepSeek вернул неожиданный ответ.',
        'hint': 'Пополнение и статистика открываются на platform.deepseek.com в новой вкладке.',
      },
      en: {
        'nav': 'Balance',
        'title': 'DeepSeek balance',
        'subtitle': 'Model responses are billed to the DeepSeek account balance.',
        'loading': 'Loading balance…',
        'refreshing': 'Refreshing…',
        'refresh': 'Refresh',
        'retryAction': 'Retry',
        'topUp': 'Top up balance',
        'usage': 'Usage and spend',
        'openSite': 'Open the DeepSeek site',
        'balanceLabel': 'Current balance',
        'updated': 'Updated {time}',
        'available': 'Available',
        'unavailable': 'Not available for billing',
        'low': 'Running low',
        'topped': 'Topped up {amount}',
        'granted': 'Bonus {amount}',
        'signedOut': 'No DeepSeek account is connected to the harness.',
        'signedOutHint': 'Sign in at platform.deepseek.com and top up — this account already answers requests.',
        'unauthorized': 'The DeepSeek access key was rejected (401).',
        'unauthorizedHint': 'Sign in at platform.deepseek.com and top up, or reconnect the account in the model settings.',
        'forbidden': 'The balance is available only from the harness interface.',
        'network': 'Could not reach DeepSeek.',
        'timeout': 'DeepSeek did not answer in time.',
        'upstream': 'DeepSeek returned error {status}.',
        'protocol': 'DeepSeek returned an unexpected answer.',
        'hint': 'Top-up and usage open on platform.deepseek.com in a new tab.',
      },
    }

    const CSS = `
.dsb-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 680px;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  line-height: 20px;
  color: var(--dsw-alias-label-primary, #eceff3);
}
.dsb-head { display: flex; flex-direction: column; gap: 4px; }
.dsb-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  color: var(--dsw-alias-label-primary, #eceff3);
}
.dsb-subtitle {
  margin: 0;
  font-size: 13px;
  line-height: 19px;
  color: var(--dsw-alias-label-secondary, #b9bec5);
}
.dsb-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  padding: 16px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.1));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1, #171a1f);
}
.dsb-card[data-tone='warn'] { border-color: var(--dsw-alias-state-warn-primary, #e2a336); }
.dsb-card[data-tone='error'] { border-color: var(--dsw-alias-state-error-primary, #e2604a); }
.dsb-figures { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; }
.dsb-amount {
  font-size: 28px;
  font-weight: 600;
  line-height: 34px;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary, #eceff3);
}
.dsb-amount[data-muted='true'] {
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
  color: var(--dsw-alias-label-secondary, #b9bec5);
}
.dsb-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.1));
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary, #b9bec5);
}
.dsb-chip[data-tone='ok'] { color: var(--dsw-alias-state-success-primary, #45b880); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #45b880) 45%, transparent); }
.dsb-chip[data-tone='warn'] { color: var(--dsw-alias-state-warn-primary, #e2a336); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #e2a336) 45%, transparent); }
.dsb-chip[data-tone='error'] { color: var(--dsw-alias-state-error-primary, #e2604a); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e2604a) 45%, transparent); }
.dsb-extra {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-secondary, #b9bec5);
}
.dsb-message { display: flex; flex-direction: column; gap: 6px; }
.dsb-message-title { font-size: 14px; font-weight: 500; line-height: 21px; }
.dsb-message-hint, .dsb-hint { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary, #b9bec5); }
.dsb-message-title[data-tone='error'] { color: var(--dsw-alias-state-error-primary, #e2604a); }
.dsb-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsb-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  min-height: 30px;
  padding: 4px 12px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.12));
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #eceff3);
  font: inherit;
  font-size: 13px;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.dsb-button[data-variant='primary'] {
  border-color: transparent;
  background: var(--dsw-alias-brand-primary, #4d6bfe);
  /* brand-primary is dark on light and light on dark: derive the label from the base surface */
  color: var(--dsw-alias-bg-base, #fff);
  font-weight: 500;
}
.dsb-button[data-variant='ghost'] { border-color: transparent; color: var(--dsw-alias-label-secondary, #b9bec5); }
.dsb-button:disabled { opacity: 0.6; cursor: default; }
@media (hover: hover) {
  .dsb-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12)); }
  .dsb-button[data-variant='primary']:hover:not(:disabled) { background: var(--dsw-alias-brand-primary, #4d6bfe); filter: brightness(1.06); }
  .dsb-button[data-variant='ghost']:hover:not(:disabled) { background: transparent; color: var(--dsw-alias-label-primary, #eceff3); }
}
.dsb-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4d6bfe); outline-offset: 2px; }
@media (max-width: 520px) {
  .dsb-actions { flex-direction: column; align-items: stretch; }
  .dsb-actions .dsb-button { width: 100%; }
}
`

    /** Inject the section stylesheet once per page. */
    function ensureStyle() {
      if (typeof document === 'undefined') return
      if (document.getElementById(STYLE_ID) !== null) return
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = CSS
      document.head.appendChild(style)
    }

    /**
     * @param {unknown} translate locale-bound translator, possibly absent
     * @returns {(key: string, vars?: object) => string} translator with the ru dictionary as a floor
     */
    function makeTranslator(translate) {
      return (key, vars) => {
        let text = null
        if (typeof translate === 'function') {
          try {
            text = translate(key)
          } catch {
            text = null
          }
        }
        if (text === null || text === undefined || text === key) text = MESSAGES.ru[key] ?? key
        return vars
          ? String(text).replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined ? match : String(vars[name])))
          : String(text)
      }
    }

    /** Currency glyphs DeepSeek bills in. */
    const CURRENCY_SYMBOL = { USD: '$', CNY: '¥' }

    /**
     * @param {string} amount decimal string from the host
     * @param {string} currency ISO currency code
     * @returns {string} "$38.06" style amount, readable but unambiguous
     */
    function money(amount, currency) {
      const symbol = CURRENCY_SYMBOL[currency] ?? (currency ? `${currency} ` : '')
      return `${symbol}${amount}`
    }

    /**
     * @param {number|undefined} value ms timestamp
     * @returns {string} local clock time
     */
    function clock(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      try {
        return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
      } catch {
        return '—'
      }
    }

    /**
     * @param {string} url destination on the DeepSeek Platform
     * @param {string} label link copy
     * @param {string} [variant] button treatment
     * @returns {object} anchor element
     */
    function platformLink(url, label, variant) {
      return h('a', {
        className: 'dsb-button',
        href: url,
        target: '_blank',
        rel: 'noreferrer noopener',
        ...(variant ? { 'data-variant': variant } : {}),
      }, label)
    }

    /** One error/notice block inside the card. */
    function Notice({ tone, title, hint, t, onRetry, retryLabel, actions }) {
      const controls = actions ?? []
      if (onRetry) {
        controls.push(h('button', { key: 'retry', type: 'button', className: 'dsb-button', onClick: onRetry }, retryLabel ?? t('retryAction')))
      }
      return h('div', { className: 'dsb-message' },
        h('span', { className: 'dsb-message-title', 'data-tone': tone }, title),
        hint ? h('p', { className: 'dsb-message-hint' }, hint) : null,
        controls.length > 0 ? h('div', { className: 'dsb-actions' }, controls) : null)
    }

    /** The "Баланс DeepSeek" settings page. */
    const BalanceSection = React.memo(function BalanceSection(props) {
      const t = makeTranslator(props && props.t)
      const [state, setState] = useState({ phase: 'loading' })
      const alive = useRef(true)

      const load = useCallback((force) => {
        setState((previous) => ({
          phase: previous.data === undefined ? 'loading' : 'refreshing',
          data: previous.data,
          error: undefined,
        }))
        const request = fetch(`${BASE}/balance${force ? '?refresh=1' : ''}`, {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { accept: 'application/json' },
        })
          .then(async (response) => {
            if (response.status === 401 || response.status === 403) {
              return { ok: false, status: 'forbidden' }
            }
            if (!response.ok) return { ok: false, status: 'http', httpStatus: response.status }
            return response.json()
          })
          .catch((error) => ({
            ok: false,
            status: error && error.name === 'TimeoutError' ? 'timeout' : 'network',
          }))
          .then((data) => {
            if (!alive.current) return
            if (data && data.ok === true) {
              setState({ phase: 'ready', data, at: Date.now() })
              return
            }
            setState((previous) => ({
              phase: 'error',
              data: previous.data,
              error: data ?? { ok: false, status: 'network' },
              at: Date.now(),
            }))
          })
        return request
      }, [])

      useEffect(() => {
        alive.current = true
        load(false)
        const timer = typeof window === 'undefined' ? undefined : window.setInterval(() => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          load(false)
        }, POLL_MS)
        return () => {
          alive.current = false
          if (timer !== undefined) window.clearInterval(timer)
        }
      }, [load])

      const data = state.data
      const wallets = data && data.status === 'ok' && Array.isArray(data.wallets) ? data.wallets : []
      const main = wallets[0]
      const links = (data && data.links) || {}
      const topUpUrl = links.topUp || 'https://platform.deepseek.com/top_up'
      const usageUrl = links.usage || 'https://platform.deepseek.com/usage'
      const siteUrl = links.platform || 'https://platform.deepseek.com/'

      let tone = 'neutral'
      if (state.phase === 'error' && state.error?.status !== 'forbidden') tone = 'error'
      else if (main !== undefined) {
        const total = Number(main.total)
        if (data.isAvailable === false) tone = 'error'
        else if (Number.isFinite(total) && total < LOW_BALANCE) tone = 'warn'
      }

      const refresh = () => load(true)
      const busy = state.phase === 'loading' || state.phase === 'refreshing'

      /** Card body per load state. */
      const body = (() => {
        if (state.phase === 'loading') {
          return h('div', { className: 'dsb-figures' },
            h('span', { className: 'dsb-amount', 'data-muted': 'true' }, t('loading')))
        }
        if (state.phase === 'error') {
          const error = state.error ?? { status: 'network' }
          if (error.status === 'forbidden') {
            return h(Notice, { tone: 'error', title: t('forbidden'), t })
          }
          const title = error.status === 'unauthorized'
            ? t('unauthorized')
            : error.status === 'signed-out'
              ? t('signedOut')
              : error.status === 'timeout'
                ? t('timeout')
                : error.status === 'upstream' && error.httpStatus
                  ? t('upstream', { status: error.httpStatus })
                  : error.status === 'http' && error.httpStatus
                    ? t('upstream', { status: error.httpStatus })
                    : error.status === 'protocol'
                      ? t('protocol')
                      : t('network')
          const hint = error.status === 'unauthorized'
            ? t('unauthorizedHint')
            : error.status === 'signed-out'
              ? t('signedOutHint')
              : null
          const siteAction = error.status === 'unauthorized' || error.status === 'signed-out'
            ? [platformLink(siteUrl, t('openSite'))]
            : []
          return h(Notice, { tone: 'error', title, hint, t, onRetry: refresh, actions: siteAction })
        }
        if (data.status === 'signed-out') {
          return h(Notice, {
            tone: 'warn',
            title: t('signedOut'),
            hint: t('signedOutHint'),
            t,
            actions: [platformLink(siteUrl, t('openSite'), 'primary')],
          })
        }
        if (data.status === 'ok') {
          const chips = []
          if (data.isAvailable === false) chips.push(h('span', { key: 'a', className: 'dsb-chip', 'data-tone': 'error' }, t('unavailable')))
          else if (tone === 'warn') chips.push(h('span', { key: 'a', className: 'dsb-chip', 'data-tone': 'warn' }, t('low')))
          else chips.push(h('span', { key: 'a', className: 'dsb-chip', 'data-tone': 'ok' }, t('available')))
          const extra = []
          if (wallets.length > 1) {
            for (const wallet of wallets.slice(1)) {
              extra.push(`${wallet.currency} · ${money(wallet.total, wallet.currency)}`)
            }
          }
          if (main.granted && Number(main.granted) > 0) {
            extra.push(t('granted', { amount: money(main.granted, main.currency) }))
          }
          if (main.toppedUp && Number(main.toppedUp) > 0 && Number(main.toppedUp) !== Number(main.total)) {
            extra.push(t('topped', { amount: money(main.toppedUp, main.currency) }))
          }
          return h(React.Fragment, null,
            h('div', { className: 'dsb-figures' },
              h('span', { className: 'dsb-amount', 'aria-label': t('balanceLabel') },
                money(main.total, main.currency)),
              chips),
            extra.length > 0 ? h('p', { className: 'dsb-extra' }, extra.join(' · ')) : null,
            h('p', { className: 'dsb-hint' },
              t('updated', { time: clock(state.at || Date.parse(data.checkedAt)) })))
        }
        return h(Notice, { tone: 'warn', title: t('network'), t, onRetry: refresh })
      })()

      const actions = h('div', { className: 'dsb-actions' },
        platformLink(topUpUrl, t('topUp'), 'primary'),
        platformLink(usageUrl, t('usage')),
        h('button', {
          type: 'button',
          className: 'dsb-button',
          'data-variant': 'ghost',
          onClick: refresh,
          disabled: busy,
        }, busy ? t('refreshing') : t('refresh')))

      return h('section', { className: 'dsb-root', 'aria-label': t('nav') },
        h('header', { className: 'dsb-head' },
          h('h2', { className: 'dsb-title' }, t('title')),
          h('p', { className: 'dsb-subtitle' }, t('subtitle'))),
        h('div', { className: 'dsb-card', 'data-tone': tone },
          body,
          actions),
        h('p', { className: 'dsb-hint' }, t('hint')))
    })

    /** Keeps one broken contribution from blanking the whole settings panel. */
    class SectionBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        try {
          console.warn('[deepseek-balance]', error)
        } catch {
          /* console may be unavailable */
        }
      }
      render() {
        if (this.state.error) return null
        return this.props.children
      }
    }

    function withBoundary(Component) {
      return function SafeSection(props) {
        return h(SectionBoundary, null, h(Component, props))
      }
    }

    function apply(ctx) {
      ensureStyle()

      const locale = ctx.get('locale')
      if (locale && typeof locale.register === 'function') {
        ctx.effect(() => locale.register(NS, MESSAGES), 'deepseek-balance: locale')
      }
      let bound = null
      try {
        bound = locale && typeof locale.bind === 'function' ? locale.bind(NS) : null
      } catch {
        bound = null
      }
      const t = makeTranslator(bound)

      ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'deepseek-balance',
        order: 5,
        label: () => t('nav'),
        locale: NS,
      }, withBoundary(BalanceSection))), 'deepseek-balance: settings section')
    }

    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
