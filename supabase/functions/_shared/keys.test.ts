import { describe, expect, it } from 'vitest'

import { secretKey } from './keys'

const env = (values: Record<string, string>) => (name: string) => values[name]

describe('secretKey (plan 08)', () => {
  it('usa la clave nueva, la `default`', () => {
    expect(
      secretKey(
        env({
          SUPABASE_SECRET_KEYS: JSON.stringify({ otra: 'sb_secret_otra', default: 'sb_secret_d' }),
          SUPABASE_SERVICE_ROLE_KEY: 'eyJ.antigua',
        }),
      ),
    ).toBe('sb_secret_d')
  })

  it('sin `default`, la primera que haya', () => {
    expect(secretKey(env({ SUPABASE_SECRET_KEYS: '{"backend":"sb_secret_b"}' }))).toBe(
      'sb_secret_b',
    )
  })

  it('sin claves nuevas (o mal escritas), la antigua', () => {
    expect(secretKey(env({ SUPABASE_SERVICE_ROLE_KEY: 'eyJ.antigua' }))).toBe('eyJ.antigua')
    expect(
      secretKey(
        env({ SUPABASE_SECRET_KEYS: 'no es json', SUPABASE_SERVICE_ROLE_KEY: 'eyJ.antigua' }),
      ),
    ).toBe('eyJ.antigua')
  })
})
