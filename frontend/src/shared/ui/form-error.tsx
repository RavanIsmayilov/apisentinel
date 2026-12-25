export const FormError = ({ error }: { error: Error | null }) =>
  error && (
    <p role="alert" className="rounded-control bg-down/14 px-4 py-3 text-down-text">
      {error.message}
    </p>
  )
