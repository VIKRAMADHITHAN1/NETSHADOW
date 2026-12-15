import { Link } from 'react-router-dom'
export default function Placeholder({ title }) {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mb-4 text-tx2">This page is planned for a later stage.</p>
      <div className="card py-16 text-center text-tx2"><h2 className="mb-1 text-[15px] font-semibold text-tx">{title} is not built yet</h2><p className="mb-4">The dashboard is the only finished view so far.</p><Link to="/" className="btn btn-pri">Back to dashboard</Link></div>
    </>
  )
}
