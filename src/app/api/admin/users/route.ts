import { NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'

async function getAuthenticatedContext() {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Sessão expirada. Faça login novamente.', status: 401 }
  }

  const { data: requesterProfile, error: profileError } = await supabase
    .from('profiles')
    .select('role, active')
    .eq('id', user.id)
    .single()

  if (profileError || !requesterProfile || requesterProfile.active !== true) {
    return {
      error: 'Seu perfil está inativo ou não possui permissão de acesso.',
      status: 403,
    }
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (!serviceRoleKey || !supabaseUrl) {
    return {
      error:
        'Chave SUPABASE_SERVICE_ROLE_KEY não configurada no arquivo .env.local do servidor.',
      status: 500,
    }
  }

  const adminAuthClient = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const isAdmin = requesterProfile.role === 'admin'
  const isGerente = requesterProfile.role === 'gerente'

  return {
    user,
    requesterProfile,
    isAdmin,
    isGerente,
    adminAuthClient,
  }
}

export async function POST(request: Request) {
  try {
    const authCheck = await getAuthenticatedContext()
    if ('error' in authCheck) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status }
      )
    }

    if (!authCheck.isAdmin) {
      return NextResponse.json(
        { error: 'Apenas administradores podem criar novos usuários.' },
        { status: 403 }
      )
    }

    const { adminAuthClient } = authCheck
    const body = await request.json()
    const fullName = String(body.full_name ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const jobTitle =
      String(body.job_title ?? '').trim() || 'Consultor Comercial'
    const phone = String(body.phone ?? '').trim() || null
    const role = ['admin', 'gerente', 'vendedor'].includes(body.role)
      ? body.role
      : 'vendedor'
    const commissionRate = Number(body.commission_rate ?? 5)
    const defaultMonthlyGoal = Number(body.default_monthly_goal ?? 50000)

    if (!fullName || !email || password.length < 6) {
      return NextResponse.json(
        {
          error:
            'Preencha nome completo, e-mail válido e uma senha com no mínimo 6 caracteres.',
        },
        { status: 400 }
      )
    }

    const { data: createdAuth, error: createAuthError } =
      await adminAuthClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      })

    if (createAuthError || !createdAuth.user) {
      return NextResponse.json(
        {
          error:
            createAuthError?.message ||
            'Não foi possível criar o usuário no Supabase Auth.',
        },
        { status: 400 }
      )
    }

    const baseProfilePayload: Record<string, unknown> = {
      id: createdAuth.user.id,
      full_name: fullName,
      email,
      role,
      job_title: jobTitle,
      commission_rate: Number.isNaN(commissionRate) ? 5 : commissionRate,
      default_monthly_goal: Number.isNaN(defaultMonthlyGoal)
        ? 50000
        : defaultMonthlyGoal,
      active: true,
    }

    let profileResult = await adminAuthClient
      .from('profiles')
      .upsert(
        phone ? { ...baseProfilePayload, phone } : baseProfilePayload,
        { onConflict: 'id' }
      )
      .select('*')
      .single()

    if (
      profileResult.error &&
      profileResult.error.message.toLowerCase().includes('phone')
    ) {
      profileResult = await adminAuthClient
        .from('profiles')
        .upsert(baseProfilePayload, { onConflict: 'id' })
        .select('*')
        .single()
    }

    if (profileResult.error) {
      return NextResponse.json(
        {
          error: `Usuário criado no Auth, mas houve erro ao salvar perfil: ${profileResult.error.message}`,
        },
        { status: 500 }
      )
    }

    return NextResponse.json({ user: profileResult.data }, { status: 201 })
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Erro interno ao cadastrar usuário.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const authCheck = await getAuthenticatedContext()
    if ('error' in authCheck) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status }
      )
    }

    const { user, requesterProfile, adminAuthClient } = authCheck
    const isAdmin = requesterProfile.role === 'admin'
    const isGerente = requesterProfile.role === 'gerente'
    const body = await request.json()
    const targetId = String(body.id ?? '').trim()

    if (!targetId) {
      return NextResponse.json(
        { error: 'ID do usuário não informado.' },
        { status: 400 }
      )
    }

    const isSelf = targetId === user.id

    if (!isAdmin && !isGerente && !isSelf) {
      return NextResponse.json(
        { error: 'Você não tem permissão para alterar outro usuário.' },
        { status: 403 }
      )
    }

    // Gerente editando outro membro da equipe: pode gerenciar apenas metas e comissão
    if (isGerente && !isSelf) {
      const { role: _discardedRole, ...gerenteEditableFields } = body
      void _discardedRole
      const commissionRate = Number(
        gerenteEditableFields.commission_rate ?? 5
      )
      const defaultMonthlyGoal = Number(
        gerenteEditableFields.default_monthly_goal ?? 50000
      )

      const { data: updatedGoalProfile, error: goalUpdateError } =
        await adminAuthClient
          .from('profiles')
          .update({
            commission_rate: Number.isNaN(commissionRate) ? 5 : commissionRate,
            default_monthly_goal: Number.isNaN(defaultMonthlyGoal)
              ? 50000
              : defaultMonthlyGoal,
            updated_at: new Date().toISOString(),
          })
          .eq('id', targetId)
          .select('*')
          .single()

      if (goalUpdateError) {
        return NextResponse.json(
          { error: `Erro ao atualizar metas: ${goalUpdateError.message}` },
          { status: 500 }
        )
      }

      return NextResponse.json({ user: updatedGoalProfile }, { status: 200 })
    }

    // Admin pode editar qualquer perfil; os demais só podem editar o próprio perfil.
    const fullName = String(body.full_name ?? '').trim()
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '').trim()

    if (!fullName || !email) {
      return NextResponse.json(
        { error: 'Nome completo e e-mail são obrigatórios.' },
        { status: 400 }
      )
    }

    if (password && password.length < 6) {
      return NextResponse.json(
        { error: 'Se informada, a nova senha deve ter no mínimo 6 caracteres.' },
        { status: 400 }
      )
    }

    const authUpdatePayload: {
      email: string
      email_confirm: boolean
      user_metadata: { full_name: string }
      password?: string
    } = {
      email,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    }

    if (password) {
      authUpdatePayload.password = password
    }

    const { error: authUpdateError } =
      await adminAuthClient.auth.admin.updateUserById(targetId, authUpdatePayload)

    if (authUpdateError) {
      return NextResponse.json(
        { error: `Erro ao atualizar autenticação: ${authUpdateError.message}` },
        { status: 400 }
      )
    }

    const profileUpdatePayload: Record<string, unknown> = {
      full_name: fullName,
      email,
      updated_at: new Date().toISOString(),
    }

    if (typeof body.job_title === 'string' && body.job_title.trim()) {
      profileUpdatePayload.job_title = body.job_title.trim()
    }

    if (body.avatar_url !== undefined) {
      profileUpdatePayload.avatar_url = body.avatar_url
        ? String(body.avatar_url).trim()
        : null
    }

    if (body.phone !== undefined) {
      profileUpdatePayload.phone = body.phone
        ? String(body.phone).trim()
        : null
    }

    // Somente admin altera cargos, inclusive no próprio perfil.
    if (isAdmin && ['admin', 'gerente', 'vendedor'].includes(body.role)) {
      profileUpdatePayload.role = body.role
    }

    // Admin altera comissão e meta em qualquer perfil. Gerente só pode alterar
    // esses campos no ramo de outro membro da equipe acima.
    if (isAdmin) {
      const commissionRate = Number(body.commission_rate ?? 5)
      const defaultMonthlyGoal = Number(body.default_monthly_goal ?? 50000)

      profileUpdatePayload.commission_rate = Number.isNaN(commissionRate)
        ? 5
        : commissionRate
      profileUpdatePayload.default_monthly_goal = Number.isNaN(
        defaultMonthlyGoal
      )
        ? 50000
        : defaultMonthlyGoal
    }

    let updateResult = await adminAuthClient
      .from('profiles')
      .update(profileUpdatePayload)
      .eq('id', targetId)
      .select('*')
      .single()

    let missingPhoneColumn = false

    if (
      updateResult.error &&
      updateResult.error.message.toLowerCase().includes('phone')
    ) {
      missingPhoneColumn = true
      const fallbackPayload = { ...profileUpdatePayload }
      delete fallbackPayload.phone

      updateResult = await adminAuthClient
        .from('profiles')
        .update(fallbackPayload)
        .eq('id', targetId)
        .select('*')
        .single()
    }

    if (updateResult.error) {
      return NextResponse.json(
        { error: `Erro ao atualizar perfil: ${updateResult.error.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        user: updateResult.data,
        warning: missingPhoneColumn
          ? 'Perfil salvo, mas a coluna phone ainda não foi adicionada na tabela profiles.'
          : undefined,
      },
      { status: 200 }
    )
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Erro interno ao atualizar usuário.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const authCheck = await getAuthenticatedContext()
    if ('error' in authCheck) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status }
      )
    }

    if (!authCheck.isAdmin) {
      return NextResponse.json(
        { error: 'Apenas administradores podem excluir usuários.' },
        { status: 403 }
      )
    }

    const { user, adminAuthClient } = authCheck
    const { searchParams } = new URL(request.url)
    const targetId = String(searchParams.get('id') ?? '').trim()

    if (!targetId) {
      return NextResponse.json(
        { error: 'ID do usuário não informado.' },
        { status: 400 }
      )
    }

    if (targetId === user.id) {
      return NextResponse.json(
        { error: 'Você não pode excluir a sua própria conta ativa.' },
        { status: 400 }
      )
    }

    const { error: deleteAuthError } =
      await adminAuthClient.auth.admin.deleteUser(targetId)

    if (deleteAuthError) {
      return NextResponse.json(
        { error: `Erro ao excluir usuário no Auth: ${deleteAuthError.message}` },
        { status: 400 }
      )
    }

    await adminAuthClient.from('profiles').delete().eq('id', targetId)

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Erro interno ao excluir usuário.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
