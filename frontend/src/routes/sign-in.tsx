import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { AuthLayout } from '@/features/auth/auth-layout'
import { SignInForm } from '@/features/auth/sign-in-form'
import { readSession } from '@/shared/api/session'

export const Route = createFileRoute('/sign-in')({
  beforeLoad: () => {
    if (readSession()) throw redirect({ to: '/' })
  },
  component: SignInPage,
})

function SignInPage() {
  const navigate = useNavigate()
  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="text-link underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm onSignedIn={() => navigate({ to: '/' })} />
    </AuthLayout>
  )
}
