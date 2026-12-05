import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { slugify } from '../lib/format'
import type { Organization } from '../lib/types'
import { Button, ErrorBanner, Field, Input, Modal } from './ui'

interface OrganizationEditorProps {
  open: boolean
  organization: Organization | null
  onClose: () => void
  onSaved: (organization: Organization, mode: 'create' | 'edit') => void
}

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function OrganizationEditor({
  open,
  organization,
  onClose,
  onSaved,
}: OrganizationEditorProps) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(organization?.name ?? '')
    setSlug(organization?.slug ?? '')
    setSlugTouched(Boolean(organization))
    setError(null)
  }, [open, organization])

  useEffect(() => {
    if (!open || organization || slugTouched) return
    setSlug(slugify(name))
  }, [name, open, organization, slugTouched])

  function handleNameChange(value: string) {
    setName(value)
    if (!organization && !slugTouched) setSlug(slugify(value))
  }

  function handleSlugChange(value: string) {
    setSlugTouched(true)
    setSlug(value.toLowerCase())
  }

  async function handleSubmit() {
    const trimmedName = name.trim()
    const trimmedSlug = slug.trim()

    if (!trimmedName) {
      setError('Organization name is required.')
      return
    }
    if (trimmedName.length > 150) {
      setError('Organization name must be 150 characters or fewer.')
      return
    }
    if (!trimmedSlug) {
      setError('Slug is required.')
      return
    }
    if (!slugPattern.test(trimmedSlug)) {
      setError('Slug can only contain lowercase letters, numbers and single hyphens.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      if (organization) {
        const updated = await api.organizations.update(organization.id, {
          name: trimmedName,
          slug: trimmedSlug,
        })
        onSaved(updated, 'edit')
      } else {
        const created = await api.organizations.create({
          name: trimmedName,
          slug: trimmedSlug,
        })
        onSaved(created, 'create')
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Could not save the organization.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={organization ? 'Edit organization' : 'New organization'}
      description={
        organization
          ? 'Update the display name or slug. The slug is part of every tenant route prefix.'
          : 'Create a tenant workspace. It starts in Pending until you activate it.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="organization-form" loading={saving}>
            {organization ? 'Save changes' : 'Create organization'}
          </Button>
        </>
      }
    >
      <form
        id="organization-form"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
      >
        {error && <ErrorBanner message={error} />}

        <div className="form-grid form-grid-single">
          <Field
            label="Organization name"
            required
            hint="Shown across the control plane, for example “Acme Commerce”."
          >
            <Input
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
              placeholder="Acme Commerce"
              autoFocus
              maxLength={150}
            />
          </Field>

          <Field
            label="Tenant slug"
            required
            hint={
              slug
                ? `Every route path must start with /${slug}/`
                : 'Lowercase letters, numbers and single hyphens.'
            }
            error={slug && !slugPattern.test(slug) ? 'Use lowercase letters, numbers and hyphens.' : undefined}
          >
            <Input
              className="mono"
              value={slug}
              onChange={(event) => handleSlugChange(event.target.value)}
              placeholder="acme-commerce"
              maxLength={100}
            />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
