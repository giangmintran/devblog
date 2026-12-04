import { getSupabaseAdmin } from '../config/supabase.js'
import { AppError } from '../middleware/errorHandler.js'

export function createContactService({ getClient = getSupabaseAdmin } = {}) {
  async function createMessage(payload) {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('contact_messages')
      .insert({
        name: payload.name,
        email: payload.email,
        subject: payload.subject || '',
        message: payload.message,
        status: 'new',
      })
      .select('id, name, email, subject, message, status, created_at')
      .single()

    if (error) {
      throw new AppError(500, 'Failed to save contact message', error.message)
    }

    return mapContactRow(data)
  }

  async function listMessages() {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('contact_messages')
      .select('id, name, email, subject, message, status, created_at')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      throw new AppError(500, 'Failed to load contact messages', error.message)
    }

    return (data || []).map(mapContactRow)
  }

  async function updateMessageStatus(id, status) {
    const supabase = getClient()
    const { data, error } = await supabase
      .from('contact_messages')
      .update({ status })
      .eq('id', id)
      .select('id, name, email, subject, message, status, created_at')
      .maybeSingle()

    if (error) {
      throw new AppError(500, 'Failed to update contact message', error.message)
    }
    if (!data) {
      throw new AppError(404, 'Contact message not found')
    }

    return mapContactRow(data)
  }

  return {
    createMessage,
    listMessages,
    updateMessageStatus,
  }
}

function mapContactRow(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  }
}
