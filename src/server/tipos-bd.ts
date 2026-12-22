export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      asignaturas: {
        Row: {
          codigo: string | null;
          creado_en: string;
          estructura: NonNullable<Json>;
          id: string;
          nombre: string;
          posicion: number;
          repite_de: string | null;
          semestre_id: string;
          usuario_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          codigo?: string | null;
          creado_en?: string;
          estructura: NonNullable<Json>;
          id?: string;
          nombre: string;
          posicion?: number;
          repite_de?: string | null;
          semestre_id: string;
          usuario_id?: string;
          version?: number;
        };
        Update: {
          codigo?: string | null;
          creado_en?: string;
          estructura?: NonNullable<Json>;
          id?: string;
          nombre?: string;
          posicion?: number;
          repite_de?: string | null;
          semestre_id?: string;
          usuario_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "asignaturas_repite_de_fkey";
            columns: ["repite_de"];
            isOneToOne: false;
            referencedRelation: "asignaturas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignaturas_semestre_id_fkey";
            columns: ["semestre_id"];
            isOneToOne: false;
            referencedRelation: "semestres";
            referencedColumns: ["id"];
          },
        ];
      };
      carreras: {
        Row: {
          creado_en: string;
          id: string;
          nombre: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          id?: string;
          nombre: string;
          usuario_id?: string;
        };
        Update: {
          creado_en?: string;
          id?: string;
          nombre?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      perfiles: {
        Row: {
          alias: string;
          creado_en: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          alias: string;
          creado_en?: string;
          usuario_id?: string;
        };
        Update: {
          alias?: string;
          creado_en?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      semestres: {
        Row: {
          carrera_id: string;
          creado_en: string;
          curso_academico: string | null;
          id: string;
          nombre: string;
          posicion: number;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          carrera_id: string;
          creado_en?: string;
          curso_academico?: string | null;
          id?: string;
          nombre: string;
          posicion?: number;
          usuario_id?: string;
        };
        Update: {
          carrera_id?: string;
          creado_en?: string;
          curso_academico?: string | null;
          id?: string;
          nombre?: string;
          posicion?: number;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "semestres_carrera_id_fkey";
            columns: ["carrera_id"];
            isOneToOne: false;
            referencedRelation: "carreras";
            referencedColumns: ["id"];
          },
        ];
      };
      traspasos: {
        Row: {
          anonimo: string;
          creado_en: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          anonimo?: string;
          creado_en?: string;
          id?: string;
        };
        Update: {
          anonimo?: string;
          creado_en?: string;
          id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      anonimo_de_traspaso: { Args: { p_traspaso: string }; Returns: string };
      borrar_anonimas_inactivas: { Args: { dias?: number }; Returns: number };
      es_cuenta_real: { Args: Record<PropertyKey, never>; Returns: boolean };
      es_mi_asignatura: { Args: { asignatura: string }; Returns: boolean };
      es_mi_carrera: { Args: { carrera: string }; Returns: boolean };
      es_mi_semestre: { Args: { semestre: string }; Returns: boolean };
      resolver_traspaso: {
        Args: { p_traer: boolean; p_traspaso: string };
        Returns: undefined;
      };
      semestres_de_traspaso: { Args: { p_traspaso: string }; Returns: number };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
