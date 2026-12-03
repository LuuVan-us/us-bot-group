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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          chat_id: number
          doc_id: string
          id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          doc_id: string
          id?: string
          sent_at?: string
        }
        Update: {
          chat_id?: number
          doc_id?: string
          id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_doc_id_fkey"
            columns: ["doc_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_relations: {
        Row: {
          confidence: number
          created_at: string
          id: string
          new_doc_id: string
          old_doc_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          created_at?: string
          id?: string
          new_doc_id: string
          old_doc_id: string
          reason: string
        }
        Update: {
          confidence?: number
          created_at?: string
          id?: string
          new_doc_id?: string
          old_doc_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "doc_relations_new_doc_id_fkey"
            columns: ["new_doc_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doc_relations_old_doc_id_fkey"
            columns: ["old_doc_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          applies_ct: string[]
          applies_khoa: number[]
          content: string
          content_hash: string
          deadline: string | null
          doc_type: Database["public"]["Enums"]["doc_type"]
          event_type: string
          fetched_at: string
          id: string
          is_amendment: boolean
          office: string | null
          posted_at: string | null
          search: unknown
          source_id: string | null
          steps: Json | null
          summary: string | null
          term: string | null
          title: string
          unit: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          applies_ct?: string[]
          applies_khoa?: number[]
          content?: string
          content_hash: string
          deadline?: string | null
          doc_type?: Database["public"]["Enums"]["doc_type"]
          event_type?: string
          fetched_at?: string
          id?: string
          is_amendment?: boolean
          office?: string | null
          posted_at?: string | null
          search?: never
          source_id?: string | null
          steps?: Json | null
          summary?: string | null
          term?: string | null
          title: string
          unit?: string | null
          url: string
        }
        Update: {
          applies_ct?: string[]
          applies_khoa?: number[]
          content?: string
          content_hash?: string
          deadline?: string | null
          doc_type?: Database["public"]["Enums"]["doc_type"]
          event_type?: string
          fetched_at?: string
          id?: string
          is_amendment?: boolean
          office?: string | null
          posted_at?: string | null
          search?: never
          source_id?: string | null
          steps?: Json | null
          summary?: string | null
          term?: string | null
          title?: string
          unit?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      job_locks: {
        Row: {
          locked_until: string
          name: string
        }
        ComputedFields: never
        Insert: {
          locked_until: string
          name: string
        }
        Update: {
          locked_until?: string
          name?: string
        }
        Relationships: []
      }
      query_logs: {
        Row: {
          answer: string | null
          cited_doc_ids: string[]
          created_at: string
          id: string
          latency_ms: number | null
          profile: Json | null
          question: string
          status: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          cited_doc_ids?: string[]
          created_at?: string
          id?: string
          latency_ms?: number | null
          profile?: Json | null
          question: string
          status: string
        }
        Update: {
          answer?: string | null
          cited_doc_ids?: string[]
          created_at?: string
          id?: string
          latency_ms?: number | null
          profile?: Json | null
          question?: string
          status?: string
        }
        Relationships: []
      }
      sources: {
        Row: {
          base_url: string
          created_at: string
          enabled: boolean
          id: string
          last_crawled_at: string | null
          link_pattern: string | null
          list_url: string
          name: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          base_url: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_crawled_at?: string | null
          link_pattern?: string | null
          list_url: string
          name: string
          unit: string
        }
        Update: {
          base_url?: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_crawled_at?: string | null
          link_pattern?: string | null
          list_url?: string
          name?: string
          unit?: string
        }
        Relationships: []
      }
      subscribers: {
        Row: {
          created_at: string
          ct: string | null
          khoa: number | null
          telegram_chat_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ct?: string | null
          khoa?: number | null
          telegram_chat_id: number
        }
        Update: {
          created_at?: string
          ct?: string | null
          khoa?: number | null
          telegram_chat_id?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      f_unaccent: { Args: { "": string }; Returns: string }
      search_documents: {
        Args: { lim?: number; q: string }
        Returns: {
          id: string
          rank: number
        }[]
      }
      try_lock: {
        Args: { lock_name: string; seconds: number }
        Returns: boolean
      }
    }
    Enums: {
      doc_type: "thong_bao" | "thu_tuc" | "quy_che" | "khac"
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
      doc_type: ["thong_bao", "thu_tuc", "quy_che", "khac"],
    },
  },
} as const
