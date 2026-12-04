import { fireEvent, screen } from '@testing-library/react'

import { NumberPrompt } from '@components/NumberPrompt'
import { VisaType } from '@lib/domain'
import { NumberPrompt as NumberPromptType } from '@lib/domain/form'
import {
  Qualifications,
  QualificationsSchema,
} from '@lib/domain/qualifications'
import {
  formConfig as engineerForm,
  EngineerQualifications,
} from '@lib/domain/visa.engineer'
import { formConfig as researcherForm } from '@lib/domain/visa.researcher'
import { withCompletedPrompt } from '@lib/domain/prompts'
import { renderWithIntl } from '../test-utils/renderWithIntl'

function getNumberPrompt(id: string): NumberPromptType {
  const prompt = engineerForm.sections.job?.find(p => p.id === id)
  if (!prompt || prompt.type !== 'NUMBER') {
    throw new Error(`Expected NUMBER prompt with id '${id}'`)
  }
  return prompt
}

describe('NumberPrompt', () => {
  describe('pre-filled state', () => {
    it('shows existing value in input when qualifications contains a value', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      // Create qualifications with a pre-existing value and mark prompt as completed
      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 1, // Bit 0 set = prompt at overallPromptIndex 0 is completed
        s: 'test-session',
        salary: 5_000_000,
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const input = screen.getByRole('textbox')
      // The value should be formatted with commas
      expect(input).toHaveValue('5,000,000')
    })
  })

  it('shows required validation error when submitting empty', () => {
    const onSubmit = jest.fn()
    const prompt = getNumberPrompt('salary')

    const qualifications = QualificationsSchema.parse({
      v: VisaType.Engineer,
      completed: 0,
      s: 'test-session',
    })

    renderWithIntl(
      <NumberPrompt
        qualifications={qualifications}
        visaType={VisaType.Engineer}
        section="job"
        prompt={prompt}
        overallPromptIndex={0}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /continue/i }))
    expect(screen.getByText(/a value is required/i)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('treats a cleared required input as unanswered', () => {
    // Researcher salary has no minimum, so only the required check stops an
    // emptied field from being saved as ¥0.
    const onSubmit = jest.fn()
    const prompt = researcherForm.sections.job?.find(p => p.id === 'salary')
    if (prompt?.type !== 'NUMBER') throw new Error('expected salary prompt')

    renderWithIntl(
      <NumberPrompt
        qualifications={QualificationsSchema.parse({
          v: VisaType.Researcher,
          completed: 0,
          s: 'test-session',
        })}
        visaType={VisaType.Researcher}
        section="job"
        prompt={prompt}
        overallPromptIndex={0}
        onSubmit={onSubmit}
      />,
    )

    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: '2500000' } })
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))

    expect(screen.getByText(/a value is required/i)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows min validation error when below min', () => {
    const onSubmit = jest.fn()
    const prompt = getNumberPrompt('salary')

    const base = QualificationsSchema.parse({
      v: VisaType.Engineer,
      completed: 0,
      s: 'test-session',
      salary: 2_999_999,
    })
    const qualifications = withCompletedPrompt(0, base)

    renderWithIntl(
      <NumberPrompt
        qualifications={qualifications}
        visaType={VisaType.Engineer}
        section="job"
        prompt={prompt}
        overallPromptIndex={0}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /continue/i }))

    expect(
      screen.getByText(/should be more than 3,000,000/i),
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows max validation error when above max', () => {
    const onSubmit = jest.fn()
    const prompt = getNumberPrompt('experience')

    const base = QualificationsSchema.parse({
      v: VisaType.Engineer,
      completed: 0,
      s: 'test-session',
      experience: 51,
    })
    const qualifications = withCompletedPrompt(0, base)

    renderWithIntl(
      <NumberPrompt
        qualifications={qualifications}
        visaType={VisaType.Engineer}
        section="job"
        prompt={prompt}
        overallPromptIndex={0}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /continue/i }))

    expect(screen.getByText(/should be less than 50/i)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits valid value (including changes) and marks prompt completed', () => {
    const onSubmit = jest.fn()
    const prompt = getNumberPrompt('salary')

    const base = QualificationsSchema.parse({
      v: VisaType.Engineer,
      completed: 0,
      s: 'test-session',
      salary: 3_000_000,
    })
    const qualifications = withCompletedPrompt(0, base)

    renderWithIntl(
      <NumberPrompt
        qualifications={qualifications}
        visaType={VisaType.Engineer}
        section="job"
        prompt={prompt}
        overallPromptIndex={0}
        onSubmit={onSubmit}
      />,
    )

    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: '3100000' } })
    fireEvent.click(screen.getByRole('button', { name: /continue/i }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const updater = onSubmit.mock.calls[0][0]
    const updated = updater(qualifications) as Qualifications &
      EngineerQualifications
    expect(updated.salary).toBe(3_100_000)
    expect(updated.completed & 1).toBe(1)
  })

  describe('isLoading state', () => {
    it('disables buttons when isLoading is true', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
          isLoading={true}
        />,
      )

      const continueButton = screen.getByRole('button', { name: /continue/i })
      const skipButton = screen.getByRole('button', { name: /skip|cannot/i })

      expect(continueButton).toBeDisabled()
      expect(skipButton).toBeDisabled()
    })

    it('shows loading spinner when isLoading is true', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      const { container } = renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
          isLoading={true}
        />,
      )

      const spinner = container.querySelector('.animate-spin')
      expect(spinner).toBeInTheDocument()
    })
  })

  describe('skip button behavior for required prompts', () => {
    it('disables skip button for required prompts', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')
      expect(prompt.required).toBe(true)

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const skipButton = screen.getByRole('button', {
        name: /cannot be skipped/i,
      })
      expect(skipButton).toBeDisabled()
    })

    it('shows "Cannot be skipped" text for required prompts', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')
      expect(prompt.required).toBe(true)

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      expect(
        screen.getByRole('button', { name: /cannot be skipped/i }),
      ).toBeInTheDocument()
    })

    it('enables skip button and shows "Skip" for optional prompts', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('experience')
      expect(prompt.required).toBeFalsy()

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const skipButton = screen.getByRole('button', {
        name: /skip this question/i,
      })
      expect(skipButton).toBeEnabled()
    })
  })

  describe('accessibility', () => {
    it('input is accessible via its name attribute for form submission', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const input = screen.getByRole('textbox')
      expect(input).toHaveAttribute('name', prompt.id)
    })

    it('buttons have accessible names', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      // Both buttons should be findable by their accessible names
      expect(
        screen.getByRole('button', { name: /continue/i }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: /cannot be skipped/i }),
      ).toBeInTheDocument()
    })

    it('input has appropriate attributes for numeric entry', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const input = screen.getByRole('textbox')

      // Input should have inputMode for mobile keyboard optimization
      expect(input).toHaveAttribute('inputMode', 'numeric')

      // Input should have pattern for validation hint
      expect(input).toHaveAttribute('pattern', '[0-9,]*')

      // Input should have min/max from prompt config
      expect(input).toHaveAttribute('min', String(prompt.config.min))
    })

    it('submit button has correct type attribute', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const continueButton = screen.getByRole('button', { name: /continue/i })
      const skipButton = screen.getByRole('button', {
        name: /cannot be skipped/i,
      })

      expect(continueButton).toHaveAttribute('type', 'submit')
      expect(skipButton).toHaveAttribute('type', 'button')
    })

    it('required prompts have skip button with explanatory title', () => {
      const onSubmit = jest.fn()
      const prompt = getNumberPrompt('salary')
      expect(prompt.required).toBe(true)

      const qualifications = QualificationsSchema.parse({
        v: VisaType.Engineer,
        completed: 0,
        s: 'test-session',
      })

      renderWithIntl(
        <NumberPrompt
          qualifications={qualifications}
          visaType={VisaType.Engineer}
          section="job"
          prompt={prompt}
          overallPromptIndex={0}
          onSubmit={onSubmit}
        />,
      )

      const skipButton = screen.getByRole('button', {
        name: /cannot be skipped/i,
      })

      // The title attribute provides additional context for why the button is disabled
      expect(skipButton).toHaveAttribute('title')
    })
  })
})
