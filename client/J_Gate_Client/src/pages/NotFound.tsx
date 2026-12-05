import { navigate } from '../lib/router'
import { Icon } from '../components/Icon'
import { Button } from '../components/ui'

export default function NotFound() {
  return (
    <div className="not-found">
      <span className="not-found-code">404</span>
      <span className="not-found-icon">
        <Icon name="route" size={26} />
      </span>
      <h1>This page took a wrong turn</h1>
      <p>
        The page you are looking for does not exist, or your role does not have access to it.
      </p>
      <Button icon="arrow-left" onClick={() => navigate('/', { replace: true })}>
        Back to dashboard
      </Button>
    </div>
  )
}
