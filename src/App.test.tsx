import { render, screen } from '@testing-library/react'
import App from './App'

test('앱 제목이 보인다', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: '이혀니 오락실' })).toBeInTheDocument()
})
