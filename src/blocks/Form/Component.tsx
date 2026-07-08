'use client'
import type { FormFieldBlock, Form as FormType } from '@payloadcms/plugin-form-builder/types'

import { useRouter } from 'next/navigation'
import React, { useCallback, useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import RichText from '@/components/RichText'
import { Button } from '@/components/ui/button'
import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'

import { fields } from './fields'
import { getClientSideURL } from '@/utilities/getURL'
import { BlockContentWrapper } from '@/blocks/BlockContentWrapper'
import type { BlockLayoutSettingsInput } from '@/utilities/blockPresentation'
import type { BlockAppearanceInput } from '@/utilities/resolveBlockAppearance'

type BaseNamedField = {
  name: string
}

type RecaptchaField = {
  action?: string
  blockType: 'recaptcha'
  errorMessage?: string
  name: string
}

type SupportedFormField = (FormFieldBlock & Partial<BaseNamedField>) | RecaptchaField
type FormValues = Record<string, string | number | boolean | undefined>

export type FormBlockType = {
  blockName?: string
  blockType?: 'formBlock'
  enableIntro: boolean
  form: FormType
  introContent?: DefaultTypedEditorState
}

export const FormBlock: React.FC<
  {
    appearance?: BlockAppearanceInput | null
    disableInnerContainer?: boolean
    id?: string
    layoutSettings?: BlockLayoutSettingsInput | null
  } & FormBlockType
> = (props) => {
  const {
    disableInnerContainer,
    id,
    layoutSettings,
    enableIntro,
    form: formFromProps,
    form: { id: formID, confirmationMessage, confirmationType, redirect, submitButtonLabel } = {},
    introContent,
  } = props
  const formFields = (formFromProps.fields || []) as SupportedFormField[]

  const defaultValues = formFields.reduce<FormValues>((acc, field) => {
    if ('name' in field && typeof field.name === 'string') {
      acc[field.name] =
        'defaultValue' in field &&
        (typeof field.defaultValue === 'string' ||
          typeof field.defaultValue === 'number' ||
          typeof field.defaultValue === 'boolean')
          ? field.defaultValue
          : undefined
    }
    return acc
  }, {})

  const formMethods = useForm<FormValues>({
    defaultValues,
  })
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = formMethods

  const [isLoading, setIsLoading] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState<boolean>()
  const [error, setError] = useState<{ message: string; status?: string } | undefined>()
  const router = useRouter()

  const recaptchaFields = formFields.filter(
    (field): field is RecaptchaField =>
      field.blockType === 'recaptcha' && typeof field.name === 'string',
  )

  const onSubmit = useCallback(
    (data: FormValues) => {
      let loadingTimerID: ReturnType<typeof setTimeout>
      const submitForm = async () => {
        setError(undefined)

        const dataToSend: Array<{ field: string; value: unknown }> = Object.entries(data).map(
          ([name, value]) => ({
          field: name,
          value,
          }),
        )

        // delay loading indicator by 1s
        loadingTimerID = setTimeout(() => {
          setIsLoading(true)
        }, 1000)

        try {
          if (recaptchaFields.length > 0) {
            const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY

            if (!siteKey) {
              throw new Error('Missing NEXT_PUBLIC_RECAPTCHA_SITE_KEY.')
            }

            const grecaptcha = window.grecaptcha

            if (!grecaptcha?.execute) {
              throw new Error('reCAPTCHA is unavailable.')
            }

            for (const field of recaptchaFields) {
              const action = field.action || 'payload_form_submit'
              const token = await new Promise<string>((resolve, reject) => {
                grecaptcha.ready(() => {
                  grecaptcha
                    .execute?.(siteKey, { action })
                    .then((value) => {
                      if (value) resolve(value)
                      else reject(new Error('reCAPTCHA token is empty.'))
                    })
                    .catch(reject)
                })
              })

              dataToSend.push({
                field: field.name,
                value: token,
              })
            }
          }

          const req = await fetch(`${getClientSideURL()}/api/form-submissions`, {
            body: JSON.stringify({
              form: formID,
              submissionData: dataToSend,
            }),
            headers: {
              'Content-Type': 'application/json',
            },
            method: 'POST',
          })

          const res = await req.json()

          clearTimeout(loadingTimerID)

          if (req.status >= 400) {
            setIsLoading(false)

            setError({
              message: res.errors?.[0]?.message || 'Internal Server Error',
              status: res.status,
            })

            return
          }

          setIsLoading(false)
          setHasSubmitted(true)

          if (confirmationType === 'redirect' && redirect) {
            const { url } = redirect

            const redirectUrl = url

            if (redirectUrl) router.push(redirectUrl)
          }
        } catch (err) {
          console.warn(err)
          setIsLoading(false)
          setError({
            message: err instanceof Error ? err.message : 'Something went wrong.',
          })
        }
      }

      void submitForm()
    },
    [router, formID, redirect, confirmationType, recaptchaFields],
  )

  return (
    <BlockContentWrapper
      className="lg:max-w-[48rem]"
      disableInnerContainer={disableInnerContainer}
      id={id ?? undefined}
      layoutSettings={layoutSettings}
    >
      {enableIntro && introContent && !hasSubmitted && (
        <RichText className="mb-8 lg:mb-12" data={introContent} enableGutter={false} />
      )}
      <div className="p-4 lg:p-6 border border-border rounded-[0.8rem]">
        <FormProvider {...formMethods}>
          {!isLoading && hasSubmitted && confirmationType === 'message' && (
            <RichText data={confirmationMessage} />
          )}
          {isLoading && !hasSubmitted && <p>Loading, please wait...</p>}
          {error && <div>{`${error.status || '500'}: ${error.message || ''}`}</div>}
          {!hasSubmitted && (
            <form id={formID} onSubmit={handleSubmit(onSubmit)}>
              <div className="mb-4 last:mb-0">
                {formFromProps &&
                  formFields.map((field, index) => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const Field: React.FC<any> = fields?.[field.blockType as keyof typeof fields]
                    if (Field) {
                      return (
                        <div className="mb-6 last:mb-0" key={index}>
                          <Field
                            form={formFromProps}
                            {...field}
                            {...formMethods}
                            control={control}
                            errors={errors}
                            register={register}
                          />
                        </div>
                      )
                    }
                    return null
                  })}
              </div>

              <Button form={formID} type="submit" variant="default">
                {submitButtonLabel}
              </Button>
            </form>
          )}
        </FormProvider>
      </div>
    </BlockContentWrapper>
  )
}
