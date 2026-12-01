import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Alert } from '@/components/ui/misc'

/** Shows a newly issued access code once. It is never retrievable again. */
export function CodeReveal({ code, name, onClose }: { code: string | null; name: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <Dialog open={!!code} onOpenChange={(o) => !o && onClose()} title="Access code issued" description={`Give this code to ${name}. It will not be shown again.`}>
      <div className="rounded-lg border border-slate-200 bg-slate-50 py-5 text-center font-mono text-2xl font-semibold tracking-[0.2em] text-slate-900" data-testid="issued-code">
        {code}
      </div>
      <Alert tone="info" className="mt-4">
        Only a secure hash is stored. If the code is lost, issue a new one with Reset access code.
      </Alert>
      <div className="mt-5 flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={async () => {
            if (code) await navigator.clipboard?.writeText(code)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  )
}
