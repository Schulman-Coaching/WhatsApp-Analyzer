/**
 * Supabase Database Client
 * Handles all database operations with proper authentication
 */

import { createClient } from '@supabase/supabase-js';

// Environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Client for authenticated users (respects RLS)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client for server-side operations (bypasses RLS)
export const supabaseAdmin = supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null;

/**
 * Get the appropriate client based on context
 * @param {boolean} useAdmin - Whether to use admin client
 * @returns Supabase client
 */
export function getClient(useAdmin = false) {
  if (useAdmin && supabaseAdmin) {
    return supabaseAdmin;
  }
  return supabase;
}

/**
 * Create a client with user's access token for RLS
 * @param {string} accessToken - User's JWT access token
 * @returns Supabase client with user context
 */
export function createUserClient(accessToken) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });
}

// Analysis Operations
export const analysisDb = {
  /**
   * Create a new analysis
   */
  async create(data, userId) {
    const { data: analysis, error } = await supabase
      .from('analyses')
      .insert({
        user_id: userId,
        filename: data.filename,
        file_hash: data.fileHash,
        total_members: data.totalMembers,
        total_messages: data.totalMessages,
        date_range_start: data.dateRange?.start,
        date_range_end: data.dateRange?.end,
        analysis_type: data.analysisType || 'sales',
        group_profile: data.groupProfile || {},
        opportunities: data.opportunities || {},
        python_analysis: data.pythonAnalysis || {},
        visualization_data: data.visualizationData || {},
        status: data.status || 'pending'
      })
      .select()
      .single();

    if (error) throw error;
    return analysis;
  },

  /**
   * Get analysis by ID
   */
  async getById(id, userId = null) {
    let query = supabase
      .from('analyses')
      .select('*')
      .eq('id', id);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.single();
    if (error) throw error;
    return data;
  },

  /**
   * Get all analyses for a user
   */
  async getByUser(userId, options = {}) {
    const { page = 1, limit = 20, orderBy = 'created_at', order = 'desc' } = options;
    const offset = (page - 1) * limit;

    const { data, error, count } = await supabase
      .from('analyses')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order(orderBy, { ascending: order === 'asc' })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return { analyses: data, total: count, page, limit };
  },

  /**
   * Update an analysis
   */
  async update(id, data, userId = null) {
    let query = supabase
      .from('analyses')
      .update(data)
      .eq('id', id);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data: updated, error } = await query.select().single();
    if (error) throw error;
    return updated;
  },

  /**
   * Delete an analysis
   */
  async delete(id, userId = null) {
    let query = supabase
      .from('analyses')
      .delete()
      .eq('id', id);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { error } = await query;
    if (error) throw error;
    return true;
  },

  /**
   * Get analysis with members
   */
  async getWithMembers(id, userId = null) {
    let query = supabase
      .from('analyses')
      .select(`
        *,
        members (*)
      `)
      .eq('id', id);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query.single();
    if (error) throw error;
    return data;
  }
};

// Member Operations
export const memberDb = {
  /**
   * Create members for an analysis
   */
  async createMany(analysisId, members) {
    const membersData = members.map(member => ({
      analysis_id: analysisId,
      name: member.name,
      phone: member.phone,
      message_count: member.messageCount,
      first_seen: member.firstSeen,
      last_active: member.lastActive,
      engagement_level: member.engagementLevel,
      sentiment_score: member.sentimentScore,
      topics: member.topics || [],
      recent_messages: member.recentMessages || []
    }));

    const { data, error } = await supabase
      .from('members')
      .insert(membersData)
      .select();

    if (error) throw error;
    return data;
  },

  /**
   * Get members for an analysis
   */
  async getByAnalysis(analysisId, options = {}) {
    const { orderBy = 'message_count', order = 'desc', limit } = options;

    let query = supabase
      .from('members')
      .select('*')
      .eq('analysis_id', analysisId)
      .order(orderBy, { ascending: order === 'asc' });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  /**
   * Update member sentiment and topics (after Python analysis)
   */
  async updateAnalysis(analysisId, memberUpdates) {
    const updates = memberUpdates.map(async (update) => {
      const { data, error } = await supabase
        .from('members')
        .update({
          sentiment_score: update.sentimentScore,
          topics: update.topics
        })
        .eq('analysis_id', analysisId)
        .eq('name', update.name)
        .select();

      if (error) throw error;
      return data;
    });

    return Promise.all(updates);
  }
};

// Job Operations
export const jobDb = {
  /**
   * Create a new job
   */
  async create(data) {
    const { data: job, error } = await supabase
      .from('jobs')
      .insert({
        analysis_id: data.analysisId,
        user_id: data.userId,
        type: data.type,
        status: 'pending',
        progress: 0
      })
      .select()
      .single();

    if (error) throw error;
    return job;
  },

  /**
   * Update job progress
   */
  async updateProgress(id, progress, stage = null) {
    const updates = { progress };
    if (stage) updates.current_stage = stage;
    if (progress === 0) updates.started_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('jobs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Complete a job
   */
  async complete(id, result) {
    const { data, error } = await supabase
      .from('jobs')
      .update({
        status: 'completed',
        progress: 100,
        result,
        completed_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Fail a job
   */
  async fail(id, errorMessage) {
    const { data, error } = await supabase
      .from('jobs')
      .update({
        status: 'failed',
        error: errorMessage,
        completed_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Get job by ID
   */
  async getById(id) {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Get pending jobs for processing
   */
  async getPending(limit = 10) {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .limit(limit);

    if (error) throw error;
    return data;
  }
};

// Profile Operations
export const profileDb = {
  /**
   * Get user profile
   */
  async get(userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Update user profile
   */
  async update(userId, data) {
    const { data: profile, error } = await supabase
      .from('profiles')
      .update(data)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return profile;
  }
};

export default {
  supabase,
  supabaseAdmin,
  getClient,
  createUserClient,
  analysis: analysisDb,
  member: memberDb,
  job: jobDb,
  profile: profileDb
};
