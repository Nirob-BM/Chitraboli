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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_activity_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: string | null
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      admin_sessions: {
        Row: {
          created_at: string
          device_info: Json | null
          expires_at: string | null
          id: string
          ip_address: string | null
          is_active: boolean | null
          last_activity: string | null
          session_token: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_info?: Json | null
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          last_activity?: string | null
          session_token: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: Json | null
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          last_activity?: string | null
          session_token?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      backup_history: {
        Row: {
          backup_type: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          backup_type: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          status?: string | null
        }
        Update: {
          backup_type?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          status?: string | null
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          product_image: string | null
          product_name: string
          product_price: number
          quantity: number
          session_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          product_image?: string | null
          product_name: string
          product_price: number
          quantity?: number
          session_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          product_image?: string | null
          product_name?: string
          product_price?: number
          quantity?: number
          session_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      cart_merge_receipts: {
        Row: {
          merge_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          merge_key: string
          user_id: string
        }
        Update: {
          merge_key?: string
          user_id?: string
        }
        Relationships: []
      }
      collections: {
        Row: {
          created_at: string
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          link_category: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          link_category?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          link_category?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          is_read: boolean
          message: string
          name: string
          phone: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_read?: boolean
          message: string
          name: string
          phone?: string | null
          subject: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_read?: boolean
          message?: string
          name?: string
          phone?: string | null
          subject?: string
        }
        Relationships: []
      }
      customer_notes: {
        Row: {
          created_at: string
          created_by: string | null
          customer_email: string
          customer_phone: string | null
          id: string
          note: string
          note_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_email: string
          customer_phone?: string | null
          id?: string
          note: string
          note_type?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_email?: string
          customer_phone?: string | null
          id?: string
          note?: string
          note_type?: string | null
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          block_reason: string | null
          created_at: string
          email: string | null
          id: string
          is_blocked: boolean | null
          name: string | null
          phone: string | null
          tags: string[] | null
          total_orders: number | null
          total_spent: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          block_reason?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_blocked?: boolean | null
          name?: string | null
          phone?: string | null
          tags?: string[] | null
          total_orders?: number | null
          total_spent?: number | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          block_reason?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_blocked?: boolean | null
          name?: string | null
          phone?: string | null
          tags?: string[] | null
          total_orders?: number | null
          total_spent?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      delivery_riders: {
        Row: {
          created_at: string
          current_latitude: number | null
          current_longitude: number | null
          current_status: string | null
          email: string | null
          id: string
          is_active: boolean | null
          license_number: string | null
          location_updated_at: string | null
          name: string
          phone: string
          profile_image_url: string | null
          updated_at: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_latitude?: number | null
          current_longitude?: number | null
          current_status?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          license_number?: string | null
          location_updated_at?: string | null
          name: string
          phone: string
          profile_image_url?: string | null
          updated_at?: string
          vehicle_type?: string | null
        }
        Update: {
          created_at?: string
          current_latitude?: number | null
          current_longitude?: number | null
          current_status?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          license_number?: string | null
          location_updated_at?: string | null
          name?: string
          phone?: string
          profile_image_url?: string | null
          updated_at?: string
          vehicle_type?: string | null
        }
        Relationships: []
      }
      linked_accounts: {
        Row: {
          email: string | null
          id: string
          is_primary: boolean | null
          linked_at: string
          provider: string
          provider_account_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          id?: string
          is_primary?: boolean | null
          linked_at?: string
          provider: string
          provider_account_id?: string | null
          user_id: string
        }
        Update: {
          email?: string | null
          id?: string
          is_primary?: boolean | null
          linked_at?: string
          provider?: string
          provider_account_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      media_library: {
        Row: {
          alt_text: string | null
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          folder: string | null
          id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          folder?: string | null
          id?: string
          uploaded_by?: string | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          folder?: string | null
          id?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          created_at: string
          display_order: number | null
          icon: string | null
          id: string
          is_visible: boolean | null
          label: string
          menu_location: string
          open_in_new_tab: boolean | null
          parent_id: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number | null
          icon?: string | null
          id?: string
          is_visible?: boolean | null
          label: string
          menu_location?: string
          open_in_new_tab?: boolean | null
          parent_id?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          display_order?: number | null
          icon?: string | null
          id?: string
          is_visible?: boolean | null
          label?: string
          menu_location?: string
          open_in_new_tab?: boolean | null
          parent_id?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          created_at: string
          email_enabled: boolean | null
          id: string
          is_enabled: boolean | null
          notification_type: string
          recipients: string[] | null
          sms_enabled: boolean | null
          template: Json | null
          updated_at: string
          whatsapp_enabled: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_enabled?: boolean | null
          id?: string
          is_enabled?: boolean | null
          notification_type: string
          recipients?: string[] | null
          sms_enabled?: boolean | null
          template?: Json | null
          updated_at?: string
          whatsapp_enabled?: boolean | null
        }
        Update: {
          created_at?: string
          email_enabled?: boolean | null
          id?: string
          is_enabled?: boolean | null
          notification_type?: string
          recipients?: string[] | null
          sms_enabled?: boolean | null
          template?: Json | null
          updated_at?: string
          whatsapp_enabled?: boolean | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          assigned_rider_id: string | null
          checkout_key: string | null
          checkout_token_hash: string | null
          created_at: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
          delivery_notes: string | null
          id: string
          items: NonNullable<Json>
          order_number: string | null
          payment_gateway: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          payment_verified_at: string | null
          payment_verified_by: string | null
          rider_assigned_at: string | null
          session_id: string | null
          status: string
          total_amount: number
          transaction_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_rider_id?: string | null
          checkout_key?: string | null
          checkout_token_hash?: string | null
          created_at?: string
          customer_address: string
          customer_email: string
          customer_name: string
          customer_phone: string
          delivery_notes?: string | null
          id?: string
          items: NonNullable<Json>
          order_number?: string | null
          payment_gateway?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          rider_assigned_at?: string | null
          session_id?: string | null
          status?: string
          total_amount: number
          transaction_id?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_rider_id?: string | null
          checkout_key?: string | null
          checkout_token_hash?: string | null
          created_at?: string
          customer_address?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          delivery_notes?: string | null
          id?: string
          items?: NonNullable<Json>
          order_number?: string | null
          payment_gateway?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          rider_assigned_at?: string | null
          session_id?: string | null
          status?: string
          total_amount?: number
          transaction_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_assigned_rider_id_fkey"
            columns: ["assigned_rider_id"]
            isOneToOne: false
            referencedRelation: "delivery_riders"
            referencedColumns: ["id"]
          },
        ]
      }
      page_content: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          display_order: number | null
          id: string
          is_visible: boolean | null
          page_slug: string
          section_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          display_order?: number | null
          id?: string
          is_visible?: boolean | null
          page_slug: string
          section_key: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          display_order?: number | null
          id?: string
          is_visible?: boolean | null
          page_slug?: string
          section_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          environment: string
          failure_reason: string | null
          gateway_payment_id: string | null
          gateway_transaction_id: string | null
          id: string
          invoice_number: string
          order_id: string
          payer_reference: string | null
          provider: string
          raw_response: Json | null
          return_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          environment?: string
          failure_reason?: string | null
          gateway_payment_id?: string | null
          gateway_transaction_id?: string | null
          id?: string
          invoice_number: string
          order_id: string
          payer_reference?: string | null
          provider: string
          raw_response?: Json | null
          return_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          environment?: string
          failure_reason?: string | null
          gateway_payment_id?: string | null
          gateway_transaction_id?: string | null
          id?: string
          invoice_number?: string
          order_id?: string
          payer_reference?: string | null
          provider?: string
          raw_response?: Json | null
          return_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string
          colors: string[] | null
          created_at: string
          description: string | null
          facebook_post_id: string | null
          featured: boolean | null
          id: string
          image_url: string | null
          images: string[] | null
          in_stock: boolean | null
          name: string
          price: number
          sizes: string[] | null
          sku: string | null
          slug: string | null
          stock_quantity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          colors?: string[] | null
          created_at?: string
          description?: string | null
          facebook_post_id?: string | null
          featured?: boolean | null
          id?: string
          image_url?: string | null
          images?: string[] | null
          in_stock?: boolean | null
          name: string
          price: number
          sizes?: string[] | null
          sku?: string | null
          slug?: string | null
          stock_quantity?: number | null
          updated_at?: string
        }
        Update: {
          category?: string
          colors?: string[] | null
          created_at?: string
          description?: string | null
          facebook_post_id?: string | null
          featured?: boolean | null
          id?: string
          image_url?: string | null
          images?: string[] | null
          in_stock?: boolean | null
          name?: string
          price?: number
          sizes?: string[] | null
          sku?: string | null
          slug?: string | null
          stock_quantity?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      profile_audit_logs: {
        Row: {
          action: string
          changed_by: string | null
          created_at: string
          field_changed: string | null
          id: string
          ip_address: string | null
          new_value: string | null
          old_value: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          ip_address?: string | null
          new_value?: string | null
          old_value?: string | null
          user_id: string
        }
        Update: {
          action?: string
          changed_by?: string | null
          created_at?: string
          field_changed?: string | null
          id?: string
          ip_address?: string | null
          new_value?: string | null
          old_value?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          created_at: string
          id: string
          images: string[] | null
          is_public: boolean
          product_id: string | null
          rating: number
          review_text: string
          reviewer_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          images?: string[] | null
          is_public?: boolean
          product_id?: string | null
          rating: number
          review_text: string
          reviewer_name: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          images?: string[] | null
          is_public?: boolean
          product_id?: string | null
          rating?: number
          review_text?: string
          reviewer_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      rider_deliveries: {
        Row: {
          assigned_at: string
          created_at: string
          delivered_at: string | null
          id: string
          notes: string | null
          order_id: string
          picked_up_at: string | null
          rider_id: string
          status: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          notes?: string | null
          order_id: string
          picked_up_at?: string | null
          rider_id: string
          status?: string | null
        }
        Update: {
          assigned_at?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          notes?: string | null
          order_id?: string
          picked_up_at?: string | null
          rider_id?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rider_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_deliveries_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "delivery_riders"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          label: string
          setting_key: string
          setting_type: string
          setting_value: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          label: string
          setting_key: string
          setting_type?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          setting_key?: string
          setting_type?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      user_addresses: {
        Row: {
          address_line1: string
          address_line2: string | null
          address_type: string | null
          city: string
          country: string | null
          created_at: string
          full_name: string
          id: string
          is_default: boolean | null
          label: string
          phone: string | null
          postal_code: string | null
          state: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          address_type?: string | null
          city: string
          country?: string | null
          created_at?: string
          full_name: string
          id?: string
          is_default?: boolean | null
          label?: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          address_type?: string | null
          city?: string
          country?: string | null
          created_at?: string
          full_name?: string
          id?: string
          is_default?: boolean | null
          label?: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          account_status: string | null
          avatar_url: string | null
          created_at: string
          date_of_birth: string | null
          email: string
          email_verified: boolean | null
          full_name: string | null
          gender: string | null
          id: string
          last_login_at: string | null
          last_login_ip: string | null
          loyalty_tier: string | null
          metadata: Json | null
          notification_preferences: Json | null
          phone: string | null
          phone_verified: boolean | null
          store_credit: number | null
          two_factor_enabled: boolean | null
          updated_at: string
          wallet_balance: number | null
        }
        ComputedFields: never
        Insert: {
          account_status?: string | null
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email: string
          email_verified?: boolean | null
          full_name?: string | null
          gender?: string | null
          id: string
          last_login_at?: string | null
          last_login_ip?: string | null
          loyalty_tier?: string | null
          metadata?: Json | null
          notification_preferences?: Json | null
          phone?: string | null
          phone_verified?: boolean | null
          store_credit?: number | null
          two_factor_enabled?: boolean | null
          updated_at?: string
          wallet_balance?: number | null
        }
        Update: {
          account_status?: string | null
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          email_verified?: boolean | null
          full_name?: string | null
          gender?: string | null
          id?: string
          last_login_at?: string | null
          last_login_ip?: string | null
          loyalty_tier?: string | null
          metadata?: Json | null
          notification_preferences?: Json | null
          phone?: string | null
          phone_verified?: boolean | null
          store_credit?: number | null
          two_factor_enabled?: boolean | null
          updated_at?: string
          wallet_balance?: number | null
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
      user_sessions: {
        Row: {
          browser: string | null
          created_at: string
          device_name: string | null
          device_type: string | null
          expires_at: string | null
          id: string
          ip_address: string | null
          is_active: boolean | null
          last_activity: string | null
          location: string | null
          os: string | null
          session_token: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          created_at?: string
          device_name?: string | null
          device_type?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          last_activity?: string | null
          location?: string | null
          os?: string | null
          session_token?: string | null
          user_id: string
        }
        Update: {
          browser?: string | null
          created_at?: string
          device_name?: string | null
          device_type?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          last_activity?: string | null
          location?: string | null
          os?: string | null
          session_token?: string | null
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          reference_id: string | null
          reference_type: string | null
          transaction_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          transaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      wishlist: {
        Row: {
          added_at: string
          id: string
          notify_price_drop: boolean | null
          notify_stock: boolean | null
          price_at_add: number | null
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          id?: string
          notify_price_drop?: boolean | null
          notify_stock?: boolean | null
          price_at_add?: number | null
          product_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          id?: string
          notify_price_drop?: boolean | null
          notify_stock?: boolean | null
          price_at_add?: number | null
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_reviews: {
        Row: {
          created_at: string | null
          id: string | null
          images: string[] | null
          product_id: string | null
          rating: number | null
          review_text: string | null
          reviewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          images?: string[] | null
          product_id?: string | null
          rating?: number | null
          review_text?: string | null
          reviewer_name?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          images?: string[] | null
          product_id?: string | null
          rating?: number | null
          review_text?: string | null
          reviewer_name?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_erase_customer_data: {
        Args: { _customer_id: string }
        Returns: Json
      }
      admin_log_profile_audit: {
        Args: {
          _action: string
          _field_changed?: string
          _new_value?: string
          _old_value?: string
          _target_user_id: string
        }
        Returns: string
      }
      current_user_is_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      log_self_profile_audit: {
        Args: {
          _action: string
          _field_changed?: string
          _new_value?: string
          _old_value?: string
        }
        Returns: string
      }
      merge_guest_cart: {
        Args: { _items: Json; _merge_key: string }
        Returns: undefined
      }
      order_status_transition_allowed: {
        Args: { _from: string; _to: string }
        Returns: boolean
      }
      slugify: { Args: { _text: string }; Returns: string }
      track_order: {
        Args: { order_id: string; phone_number: string }
        Returns: {
          created_at: string
          customer_name: string
          id: string
          items: Json
          rider_assigned_at: string
          rider_id: string
          rider_name: string
          rider_phone: string
          rider_vehicle_type: string
          status: string
          total_amount: number
        }[]
      }
      user_has_ordered: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "user"
        | "super_admin"
        | "content_manager"
        | "order_manager"
        | "support_agent"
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
      app_role: [
        "admin",
        "user",
        "super_admin",
        "content_manager",
        "order_manager",
        "support_agent",
      ],
    },
  },
} as const
