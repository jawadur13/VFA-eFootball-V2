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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      competition_teams: {
        Row: {
          competition_id: string
          id: string
          seed: number | null
          team_id: string
        }
        Insert: {
          competition_id: string
          id?: string
          seed?: number | null
          team_id: string
        }
        Update: {
          competition_id?: string
          id?: string
          seed?: number | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competition_teams_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_teams_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      competition_weeks: {
        Row: {
          created_at: string
          deadline: string
          id: string
          name: string | null
          number: number
          start_date: string
          status: Database["public"]["Enums"]["week_status"]
        }
        Insert: {
          created_at?: string
          deadline: string
          id?: string
          name?: string | null
          number: number
          start_date: string
          status?: Database["public"]["Enums"]["week_status"]
        }
        Update: {
          created_at?: string
          deadline?: string
          id?: string
          name?: string | null
          number?: number
          start_date?: string
          status?: Database["public"]["Enums"]["week_status"]
        }
        Relationships: []
      }
      competitions: {
        Row: {
          champion_team_id: string | null
          code: Database["public"]["Enums"]["competition_code"]
          config: Json | null
          created_at: string
          format: Database["public"]["Enums"]["competition_format"]
          id: string
          name: string
          slug: string
          status: Database["public"]["Enums"]["competition_status"]
          tie_breakers: Json
        }
        Insert: {
          champion_team_id?: string | null
          code: Database["public"]["Enums"]["competition_code"]
          config?: Json | null
          created_at?: string
          format: Database["public"]["Enums"]["competition_format"]
          id?: string
          name: string
          slug: string
          status?: Database["public"]["Enums"]["competition_status"]
          tie_breakers?: Json
        }
        Update: {
          champion_team_id?: string | null
          code?: Database["public"]["Enums"]["competition_code"]
          config?: Json | null
          created_at?: string
          format?: Database["public"]["Enums"]["competition_format"]
          id?: string
          name?: string
          slug?: string
          status?: Database["public"]["Enums"]["competition_status"]
          tie_breakers?: Json
        }
        Relationships: [
          {
            foreignKeyName: "competitions_champion_team_id_fkey"
            columns: ["champion_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      group_teams: {
        Row: {
          group_id: string
          team_id: string
        }
        Insert: {
          group_id: string
          team_id: string
        }
        Update: {
          group_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_teams_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_teams_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          id: string
          name: string
          order: number
          stage_id: string
        }
        Insert: {
          id?: string
          name: string
          order: number
          stage_id: string
        }
        Update: {
          id?: string
          name?: string
          order?: number
          stage_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
        ]
      }
      managers: {
        Row: {
          bio: string | null
          created_at: string
          id: string
          name: string
          nickname: string | null
          photo_url: string | null
          profile_id: string
          socials: Json | null
        }
        Insert: {
          bio?: string | null
          created_at?: string
          id?: string
          name: string
          nickname?: string | null
          photo_url?: string | null
          profile_id: string
          socials?: Json | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          id?: string
          name?: string
          nickname?: string | null
          photo_url?: string | null
          profile_id?: string
          socials?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "managers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      match_legs: {
        Row: {
          away_score: number | null
          away_team_id: string
          home_score: number | null
          home_team_id: string
          id: string
          leg: number
          match_id: string
          played_at: string | null
        }
        Insert: {
          away_score?: number | null
          away_team_id: string
          home_score?: number | null
          home_team_id: string
          id?: string
          leg: number
          match_id: string
          played_at?: string | null
        }
        Update: {
          away_score?: number | null
          away_team_id?: string
          home_score?: number | null
          home_team_id?: string
          id?: string
          leg?: number
          match_id?: string
          played_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_legs_away_team_id_fkey"
            columns: ["away_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_legs_home_team_id_fkey"
            columns: ["home_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_legs_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          away_pens: number | null
          away_score: number | null
          away_team_id: string | null
          bracket_slot: string | null
          competition_id: string
          created_at: string
          extra_time: boolean
          group_id: string | null
          home_pens: number | null
          home_score: number | null
          home_team_id: string | null
          id: string
          is_two_legged: boolean
          next_match_id: string | null
          next_slot: string | null
          penalties: boolean
          round_id: string | null
          scheduled_at: string | null
          stage_id: string
          status: Database["public"]["Enums"]["match_status"]
          week_id: string | null
          winner_team_id: string | null
        }
        Insert: {
          away_pens?: number | null
          away_score?: number | null
          away_team_id?: string | null
          bracket_slot?: string | null
          competition_id: string
          created_at?: string
          extra_time?: boolean
          group_id?: string | null
          home_pens?: number | null
          home_score?: number | null
          home_team_id?: string | null
          id?: string
          is_two_legged?: boolean
          next_match_id?: string | null
          next_slot?: string | null
          penalties?: boolean
          round_id?: string | null
          scheduled_at?: string | null
          stage_id: string
          status?: Database["public"]["Enums"]["match_status"]
          week_id?: string | null
          winner_team_id?: string | null
        }
        Update: {
          away_pens?: number | null
          away_score?: number | null
          away_team_id?: string | null
          bracket_slot?: string | null
          competition_id?: string
          created_at?: string
          extra_time?: boolean
          group_id?: string | null
          home_pens?: number | null
          home_score?: number | null
          home_team_id?: string | null
          id?: string
          is_two_legged?: boolean
          next_match_id?: string | null
          next_slot?: string | null
          penalties?: boolean
          round_id?: string | null
          scheduled_at?: string | null
          stage_id?: string
          status?: Database["public"]["Enums"]["match_status"]
          week_id?: string | null
          winner_team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_away_team_id_fkey"
            columns: ["away_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_home_team_id_fkey"
            columns: ["home_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_next_match_id_fkey"
            columns: ["next_match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "competition_weeks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_winner_team_id_fkey"
            columns: ["winner_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      news: {
        Row: {
          author_id: string
          body: string
          cover_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["news_status"]
          title: string
        }
        Insert: {
          author_id: string
          body: string
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["news_status"]
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["news_status"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      player_match_stats: {
        Row: {
          assists: number
          competition_id: string
          goals: number
          id: string
          match_id: string
          player_id: string
          team_id: string
        }
        Insert: {
          assists?: number
          competition_id: string
          goals?: number
          id?: string
          match_id: string
          player_id: string
          team_id: string
        }
        Update: {
          assists?: number
          competition_id?: string
          goals?: number
          id?: string
          match_id?: string
          player_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_match_stats_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_match_stats_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_match_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_match_stats_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          created_at: string
          id: string
          jersey_no: number | null
          name: string
          photo_url: string | null
          position: Database["public"]["Enums"]["player_position"]
          rating: number | null
          team_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          jersey_no?: number | null
          name: string
          photo_url?: string | null
          position: Database["public"]["Enums"]["player_position"]
          rating?: number | null
          team_id: string
        }
        Update: {
          created_at?: string
          id?: string
          jersey_no?: number | null
          name?: string
          photo_url?: string | null
          position?: Database["public"]["Enums"]["player_position"]
          rating?: number | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      rounds: {
        Row: {
          id: string
          label: string | null
          number: number
          stage_id: string
        }
        Insert: {
          id?: string
          label?: string | null
          number: number
          stage_id: string
        }
        Update: {
          id?: string
          label?: string | null
          number?: number
          stage_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rounds_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
        ]
      }
      stages: {
        Row: {
          competition_id: string
          created_at: string
          id: string
          name: string
          order: number
          type: Database["public"]["Enums"]["stage_type"]
        }
        Insert: {
          competition_id: string
          created_at?: string
          id?: string
          name: string
          order: number
          type: Database["public"]["Enums"]["stage_type"]
        }
        Update: {
          competition_id?: string
          created_at?: string
          id?: string
          name?: string
          order?: number
          type?: Database["public"]["Enums"]["stage_type"]
        }
        Relationships: [
          {
            foreignKeyName: "stages_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      standings: {
        Row: {
          drawn: number
          goal_diff: number | null
          goals_against: number
          goals_for: number
          group_id: string | null
          id: string
          lost: number
          played: number
          points: number
          rank: number | null
          stage_id: string
          team_id: string
          won: number
        }
        Insert: {
          drawn?: number
          goal_diff?: number | null
          goals_against?: number
          goals_for?: number
          group_id?: string | null
          id?: string
          lost?: number
          played?: number
          points?: number
          rank?: number | null
          stage_id: string
          team_id: string
          won?: number
        }
        Update: {
          drawn?: number
          goal_diff?: number | null
          goals_against?: number
          goals_for?: number
          group_id?: string | null
          id?: string
          lost?: number
          played?: number
          points?: number
          rank?: number | null
          stage_id?: string
          team_id?: string
          won?: number
        }
        Relationships: [
          {
            foreignKeyName: "standings_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standings_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          bio: string | null
          created_at: string
          founded: string | null
          id: string
          logo_url: string | null
          manager_id: string | null
          name: string
          short_name: string
          slug: string
          socials: Json | null
        }
        Insert: {
          bio?: string | null
          created_at?: string
          founded?: string | null
          id?: string
          logo_url?: string | null
          manager_id?: string | null
          name: string
          short_name: string
          slug: string
          socials?: Json | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          founded?: string | null
          id?: string
          logo_url?: string | null
          manager_id?: string | null
          name?: string
          short_name?: string
          slug?: string
          socials?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: true
            referencedRelation: "managers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      player_competition_stats: {
        Row: {
          appearances: number | null
          assists: number | null
          competition_id: string | null
          goals: number | null
          involvement: number | null
          player_id: string | null
          team_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_match_stats_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_match_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_match_stats_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      player_overall_stats: {
        Row: {
          appearances: number | null
          assists: number | null
          goals: number | null
          involvement: number | null
          player_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_match_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      current_manager_id: { Args: never; Returns: string }
      is_admin: { Args: never; Returns: boolean }
      recompute_stage_standings: {
        Args: { p_stage_id: string }
        Returns: undefined
      }
      reset_season: { Args: never; Returns: undefined }
    }
    Enums: {
      competition_code: "VPL" | "VCL" | "VCC" | "VSS"
      competition_format: "round_robin" | "swiss_ko" | "groups_ko" | "knockout"
      competition_status: "draft" | "active" | "completed"
      match_status: "scheduled" | "live" | "played" | "postponed" | "bye"
      news_status: "draft" | "published"
      player_position: "GK" | "DF" | "MF" | "FW"
      stage_type: "league" | "group" | "knockout" | "swiss"
      user_role: "admin" | "manager"
      week_status: "open" | "completed"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      competition_code: ["VPL", "VCL", "VCC", "VSS"],
      competition_format: ["round_robin", "swiss_ko", "groups_ko", "knockout"],
      competition_status: ["draft", "active", "completed"],
      match_status: ["scheduled", "live", "played", "postponed", "bye"],
      news_status: ["draft", "published"],
      player_position: ["GK", "DF", "MF", "FW"],
      stage_type: ["league", "group", "knockout", "swiss"],
      user_role: ["admin", "manager"],
      week_status: ["open", "completed"],
    },
  },
} as const
