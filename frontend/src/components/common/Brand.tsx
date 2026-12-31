import { Link } from 'react-router-dom'
import { brand } from '../../config/brand'

type Tone = 'dark' | 'light' | 'mono'
export function Wordmark({ tone = 'dark', compact = false }: { tone?: Tone; compact?: boolean }) {
  return (
    <span className={'brand brand-' + tone} aria-label={brand.name}>
      <i aria-hidden="true" style={{ maskImage: 'url(' + brand.symbol + ')' }} />
      {!compact && <span>{brand.name}</span>}
    </span>
  )
}

export default function Brand() {
  return (
    <Link to="/" className="brand-link" aria-label={brand.name + ' home'}>
      <Wordmark />
    </Link>
  )
}
