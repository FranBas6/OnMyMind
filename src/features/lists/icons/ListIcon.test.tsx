import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ListIcon } from './ListIcon'

describe('ListIcon', () => {
  it('con nombre, su inicial', () => {
    const { container } = render(<ListIcon name="casa" color="coral" />)
    expect(container.textContent).toBe('C')
  })

  it('sin nombre todavía, el icono de lista y no un «·» suelto (QA H27)', () => {
    const { container } = render(<ListIcon name="  " color="coral" />)
    expect(container.textContent).toBe('')
    expect(container.querySelector('svg')).not.toBeNull()
  })
})
