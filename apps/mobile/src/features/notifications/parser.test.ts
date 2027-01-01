import { describe, expect, it } from 'vitest'
import {
  type BankSettings,
  buildDedupeKey,
  parseBankNotification,
} from './parser'

const settings: BankSettings = {
  enabled: true,
  banks: {
    banamex: { enabled: true, packages: ['mx.banamex.example'] },
    nu: { enabled: true, packages: ['com.nu.example'] },
    rappicard: { enabled: true, packages: ['mx.rappicard.example'] },
  },
}

describe('bank notification parser', () => {
  it('parses a Nu approved purchase without duplicating title and body amount', () => {
    const draft = parseBankNotification(
      {
        packageName: 'com.nu.example',
        title: 'Compra aprobada por $16,667.56',
        text: 'Compraste en AIRBNB * HMJFZCNESA con tu tarjeta con terminación 6325 por $16,667.56.',
        postTime: Date.UTC(2026, 2, 16, 20, 24),
      },
      settings,
    )
    expect(draft).toMatchObject({
      bank_key: 'nu',
      amount: 16667.56,
      currency: 'MXN',
      merchant_name: 'AIRBNB * HMJFZCNESA',
      parse_confidence: 'high',
    })
  })

  it('parses both Banamex Retiro/Compra variants', () => {
    const first = parseBankNotification(
      {
        packageName: 'mx.banamex.example',
        title: 'Notificacion',
        text: 'Retiro/Compra VTA A BORDO VAEROBUS CIU JOY BANAMEX711 monto $214.00 el 16/04/26 06:34:01 PM. Auto. 719109',
        postTime: Date.UTC(2026, 3, 16, 23, 35),
      },
      settings,
    )
    expect(first).toMatchObject({
      bank_key: 'banamex',
      amount: 214,
      merchant_name: 'VTA A BORDO VAEROBUS CIU JOY BANAMEX711',
      parse_confidence: 'high',
    })

    const second = parseBankNotification(
      {
        packageName: 'mx.banamex.example',
        title: 'Notificacion',
        text: 'Retiro/Compra INTERSERVER.NET SEC - ADICIONAL 952 monto $ 272.42 el 29/09/26 11:01:29 PM. Auto. 830651',
        postTime: Date.UTC(2026, 8, 30, 5, 2),
      },
      settings,
    )
    expect(second).toMatchObject({
      bank_key: 'banamex',
      amount: 272.42,
      merchant_name: 'INTERSERVER.NET SEC - ADICIONAL 952',
    })
  })

  it('ignores transfers, OTPs and packages outside the allowlist', () => {
    expect(
      parseBankNotification(
        {
          packageName: 'com.nu.example',
          title: '¡Recibiste una transferencia!',
          text: 'Recibiste $10,000.00 en tu Cuenta Nu.',
          postTime: Date.UTC(2026, 7, 18, 23, 24),
        },
        settings,
      ),
    ).toBeNull()
    expect(
      parseBankNotification(
        {
          packageName: 'com.google.android.gm',
          title: 'Nu',
          text: '¡Recibiste una transferencia!',
          postTime: Date.UTC(2026, 7, 18, 23, 24),
        },
        settings,
      ),
    ).toBeNull()
    expect(
      parseBankNotification(
        {
          packageName: 'com.nu.example',
          title: 'Código de verificación',
          text: 'Tu código es 123456 por $10.00',
          postTime: Date.now(),
        },
        settings,
      ),
    ).toBeNull()
  })

  it('creates a safe partial draft for an unrecognized Rappicard charge', () => {
    const draft = parseBankNotification(
      {
        packageName: 'mx.rappicard.example',
        title: 'Rappicard',
        text: 'Compra con cargo de $450.00 en comercio',
        postTime: Date.UTC(2026, 9, 1, 15, 0),
      },
      settings,
    )
    expect(draft).toMatchObject({
      bank_key: 'rappicard',
      parse_confidence: 'partial',
    })
    expect(draft?.amount).toBeUndefined()
    expect(draft?.merchant_name).toBeUndefined()
  })

  it('produces a stable dedupe key within the two-minute window', () => {
    const first = buildDedupeKey(
      'nu',
      16667.56,
      'Airbnb * HMJFZCNESA',
      '2026-03-16T20:24:00.000Z',
    )
    const second = buildDedupeKey(
      'nu',
      16667.56,
      'AIRBNB HMJFZCNESA',
      '2026-03-16T20:25:30.000Z',
    )
    expect(first).toBe(second)
    expect(first.length).toBeLessThanOrEqual(128)
  })
})
