export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      api_quota_settings: {
        Row: {
          created_at: string
          daily_quota: number
          parent_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_quota?: number
          parent_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_quota?: number
          parent_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          color: string | null
          created_at: string
          created_by: string | null
          icon: string
          id: string
          is_default: boolean
          name_en: string
          name_es: string
          name_pt: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          icon?: string
          id?: string
          is_default?: boolean
          name_en: string
          name_es: string
          name_pt: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          icon?: string
          id?: string
          is_default?: boolean
          name_en?: string
          name_es?: string
          name_pt?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      channel_recommendations_cache: {
        Row: {
          generated_at: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          generated_at?: string
          payload: NonNullable<Json>
          user_id: string
        }
        Update: {
          generated_at?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      child_profiles: {
        Row: {
          age: number | null
          avatar_emoji: string
          created_at: string
          daily_screen_time_minutes: number
          id: string
          parent_user_id: string
          profile_name: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_emoji?: string
          created_at?: string
          daily_screen_time_minutes?: number
          id?: string
          parent_user_id: string
          profile_name: string
        }
        Update: {
          age?: number | null
          avatar_emoji?: string
          created_at?: string
          daily_screen_time_minutes?: number
          id?: string
          parent_user_id?: string
          profile_name?: string
        }
        Relationships: []
      }
      family_members: {
        Row: {
          created_at: string
          family_id: string
          id: string
          invited_email: string | null
          role: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          family_id: string
          id?: string
          invited_email?: string | null
          role: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          family_id?: string
          id?: string
          invited_email?: string | null
          role?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          child_profile_id: string
          created_at: string
          id: string
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          child_profile_id: string
          created_at?: string
          id?: string
          youtube_video_id: string
        }
        Update: {
          child_profile_id?: string
          created_at?: string
          id?: string
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      impersonation_logs: {
        Row: {
          actor_user_id: string
          created_at: string
          ended_at: string | null
          id: string
          started_at: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          created_at?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          target_user_id: string
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          target_user_id?: string
        }
        Relationships: []
      }
      linked_accounts: {
        Row: {
          created_at: string
          email: string
          id: string
          last_used_at: string | null
          linked_user_id: string | null
          primary_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          last_used_at?: string | null
          linked_user_id?: string | null
          primary_user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          last_used_at?: string | null
          linked_user_id?: string | null
          primary_user_id?: string
        }
        Relationships: []
      }
      parent_pins: {
        Row: {
          created_at: string
          pin_hash: string
          unlocked_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          pin_hash: string
          unlocked_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          pin_hash?: string
          unlocked_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_access_log: {
        Row: {
          action: string
          actor_level: string | null
          actor_user_id: string
          created_at: string
          details: Json | null
          family_id: string | null
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_level?: string | null
          actor_user_id: string
          created_at?: string
          details?: Json | null
          family_id?: string | null
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_level?: string | null
          actor_user_id?: string
          created_at?: string
          details?: Json | null
          family_id?: string | null
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      platform_staff: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          legacy_dual_identity: boolean
          level: string
          notes: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          legacy_dual_identity?: boolean
          level: string
          notes?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          legacy_dual_identity?: boolean
          level?: string
          notes?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          id: string
          name: string | null
          onboarding_completed_at: string | null
          onboarding_status: string
          onboarding_step: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id: string
          name?: string | null
          onboarding_completed_at?: string | null
          onboarding_status?: string
          onboarding_step?: number
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          onboarding_completed_at?: string | null
          onboarding_status?: string
          onboarding_step?: number
        }
        Relationships: []
      }
      screen_time_alerts: {
        Row: {
          child_profile_id: string
          created_at: string
          date: string
          id: string
          parent_id: string
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          child_profile_id: string
          created_at?: string
          date: string
          id?: string
          parent_id: string
          resolved_at?: string | null
          status?: string
        }
        Update: {
          child_profile_id?: string
          created_at?: string
          date?: string
          id?: string
          parent_id?: string
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "screen_time_alerts_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      screen_time_daily: {
        Row: {
          bonus_minutes: number
          child_profile_id: string
          date: string
          id: string
          minutes_watched: number
        }
        ComputedFields: never
        Insert: {
          bonus_minutes?: number
          child_profile_id: string
          date: string
          id?: string
          minutes_watched?: number
        }
        Update: {
          bonus_minutes?: number
          child_profile_id?: string
          date?: string
          id?: string
          minutes_watched?: number
        }
        Relationships: [
          {
            foreignKeyName: "screen_time_daily_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_grants: {
        Row: {
          created_at: string
          expires_at: string
          family_id: string
          granted_by: string
          id: string
          reason: string | null
          revoked_at: string | null
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          family_id: string
          granted_by: string
          id?: string
          reason?: string | null
          revoked_at?: string | null
          starts_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          family_id?: string
          granted_by?: string
          id?: string
          reason?: string | null
          revoked_at?: string | null
          starts_at?: string
        }
        Relationships: []
      }
      sync_settings: {
        Row: {
          auto_paused: boolean
          created_at: string
          frequency: Database["public"]["Enums"]["sync_frequency"]
          last_active_at: string
          last_run_at: string | null
          parent_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_paused?: boolean
          created_at?: string
          frequency?: Database["public"]["Enums"]["sync_frequency"]
          last_active_at?: string
          last_run_at?: string | null
          parent_user_id: string
          updated_at?: string
        }
        Update: {
          auto_paused?: boolean
          created_at?: string
          frequency?: Database["public"]["Enums"]["sync_frequency"]
          last_active_at?: string
          last_run_at?: string | null
          parent_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tv_login_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          secret: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          secret: string
          status?: string
          user_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          secret?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      videos_cache: {
        Row: {
          created_at: string
          description: string | null
          duration_seconds: number | null
          id: string
          parent_user_id: string
          published_at: string | null
          thumbnail_url: string | null
          title: string
          whitelist_channel_id: string
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          parent_user_id: string
          published_at?: string | null
          thumbnail_url?: string | null
          title: string
          whitelist_channel_id: string
          youtube_video_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          parent_user_id?: string
          published_at?: string | null
          thumbnail_url?: string | null
          title?: string
          whitelist_channel_id?: string
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_cache_whitelist_channel_id_fkey"
            columns: ["whitelist_channel_id"]
            isOneToOne: false
            referencedRelation: "whitelist_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_history: {
        Row: {
          child_profile_id: string
          id: string
          total_seconds: number | null
          watch_progress_seconds: number
          watched_at: string
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          child_profile_id: string
          id?: string
          total_seconds?: number | null
          watch_progress_seconds?: number
          watched_at?: string
          youtube_video_id: string
        }
        Update: {
          child_profile_id?: string
          id?: string
          total_seconds?: number | null
          watch_progress_seconds?: number
          watched_at?: string
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_history_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      whitelist_channels: {
        Row: {
          active: boolean
          category: string
          channel_description: string | null
          channel_handle: string | null
          channel_name: string
          channel_thumbnail_url: string | null
          created_at: string
          id: string
          language: string
          last_synced_at: string | null
          parent_user_id: string
          pending_updates: Json | null
          pending_updates_at: string | null
          youtube_channel_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          channel_description?: string | null
          channel_handle?: string | null
          channel_name: string
          channel_thumbnail_url?: string | null
          created_at?: string
          id?: string
          language?: string
          last_synced_at?: string | null
          parent_user_id: string
          pending_updates?: Json | null
          pending_updates_at?: string | null
          youtube_channel_id: string
        }
        Update: {
          active?: boolean
          category?: string
          channel_description?: string | null
          channel_handle?: string | null
          channel_name?: string
          channel_thumbnail_url?: string | null
          created_at?: string
          id?: string
          language?: string
          last_synced_at?: string | null
          parent_user_id?: string
          pending_updates?: Json | null
          pending_updates_at?: string | null
          youtube_channel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whitelist_channels_category_fkey"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["slug"]
          },
        ]
      }
      youtube_api_usage: {
        Row: {
          calls: number
          created_at: string
          day: string
          id: string
          operation: string
          parent_user_id: string
          units: number
          updated_at: string
          whitelist_channel_id: string | null
        }
        ComputedFields: never
        Insert: {
          calls?: number
          created_at?: string
          day?: string
          id?: string
          operation: string
          parent_user_id: string
          units?: number
          updated_at?: string
          whitelist_channel_id?: string | null
        }
        Update: {
          calls?: number
          created_at?: string
          day?: string
          id?: string
          operation?: string
          parent_user_id?: string
          units?: number
          updated_at?: string
          whitelist_channel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "youtube_api_usage_whitelist_channel_id_fkey"
            columns: ["whitelist_channel_id"]
            isOneToOne: false
            referencedRelation: "whitelist_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      youtube_sync_runs: {
        Row: {
          channels_processed: number
          created_at: string
          errors: Json | null
          finished_at: string | null
          id: string
          parent_user_id: string
          source: string
          started_at: string
          units_used: number
          videos_imported: number
        }
        ComputedFields: never
        Insert: {
          channels_processed?: number
          created_at?: string
          errors?: Json | null
          finished_at?: string | null
          id?: string
          parent_user_id: string
          source?: string
          started_at?: string
          units_used?: number
          videos_imported?: number
        }
        Update: {
          channels_processed?: number
          created_at?: string
          errors?: Json | null
          finished_at?: string | null
          id?: string
          parent_user_id?: string
          source?: string
          started_at?: string
          units_used?: number
          videos_imported?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_family_invite: {
        Args: { _email: string; _user: string }
        Returns: string
      }
      effective_family_id: { Args: { _user: string }; Returns: string }
      has_platform_level: {
        Args: { _min_level: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_youtube_usage: {
        Args: {
          _calls: number
          _channel: string
          _day: string
          _operation: string
          _parent: string
          _units: number
        }
        Returns: undefined
      }
      is_family_member: { Args: { _family: string }; Returns: boolean }
      is_family_member_of: {
        Args: { _family: string; _user: string }
        Returns: boolean
      }
      platform_level_rank: { Args: { _level: string }; Returns: number }
      search_users: {
        Args: { term: string }
        Returns: {
          avatar_url: string
          email: string
          id: string
          name: string
        }[]
      }
      transfer_family_ownership: {
        Args: { _family: string; _from: string; _to: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "superadmin"
      sync_frequency: "off" | "daily" | "weekly" | "monthly" | "biweekly"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["superadmin"],
      sync_frequency: ["off", "daily", "weekly", "monthly", "biweekly"],
    },
  },
} as const
