
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { User, ParkingSpot, RequestPart, Vehicle, HistoryLog, ReworkSession, Role, HistoryCategory, ChatMessage, ProductionBatch, LineMessage, ResponsibleTask } from '../types';
import * as XLSX from 'xlsx';

const SUPABASE_URL = 'https://uqahfzuoujqtgglsctei.supabase.co';
const SUPABASE_KEY = 'sb_publishable_NS2oWxTl5HFBkw0N4iBzLg_GRsHOb4A';

class SupabaseService {
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  }

  private mapUser(row: any): User {
    return {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      role: row.role as Role,
      photoUrl: row.photo_url,
      password: row.password, 
      permissions: row.permissions || [],
      reworkerStatus: row.reworker_status
    };
  }

  private mapSpot(row: any): ParkingSpot {
    return {
      id: row.id,
      lane: row.lane,
      number: row.number,
      area: row.area,
      vin: row.vin,
      allocatedAt: row.allocated_at,
      allocatedBy: row.allocated_by,
      shop: row.shop,
      waitingParts: !!row.waiting_parts,
      priority: !!row.priority,
      priorityComment: row.priority_comment,
      reallocationReason: row.reallocation_reason,
      callQuality: !!row.call_quality,
      observations: row.observations,
      missingParts: row.missing_parts,
      qualityCallCount: row.quality_call_count,
      missingPartsFinalized: !!row.missing_parts_finalized
    };
  }

  private mapVehicle(v: any): Vehicle {
    return { 
      vin: v.vin, 
      model: v.model, 
      color: v.color, 
      origin: v.origin, 
      destination: v.destination, 
      status: v.status, 
      missingParts: v.missing_parts, 
      observations: v.observations, 
      createdAt: v.created_at, 
      createdBy: v.created_by, 
      history: [],
      finishedAt: v.finished_at,
      responsibles: v.responsibles ? (typeof v.responsibles === 'string' ? JSON.parse(v.responsibles) : v.responsibles) : []
    };
  }

  private mapRequest(row: any): RequestPart {
    return {
      id: row.id,
      vin: row.vin,
      line: row.line,
      partNumber: row.part_number,
      partName: row.part_name,
      quantity: row.quantity,
      reason: row.reason,
      requester: row.requester,
      requestedAt: row.requested_at,
      status: row.status,
      type: row.type,
      color: row.color,
      approvedAt: row.approved_at,
      receivedAt: row.received_at,
      rejectedAt: row.rejected_at,
      rejectionReason: row.rejection_reason,
      lotNumber: row.lot_number,
      processedBy: row.processed_by,
      withdrawalBatch: row.withdrawal_batch,
      withdrawalCase: row.withdrawal_case
    };
  }

  async login(username: string, password: string): Promise<{ user: User | null, error: string | null }> {
    try {
      const { data, error } = await this.supabase.from('users').select('*').eq('username', username).eq('password', password).maybeSingle();
      if (error) return { user: null, error: error.message };
      if (!data) return { user: null, error: 'Invalid credentials' };
      return { user: this.mapUser(data), error: null };
    } catch (e: any) { return { user: null, error: e.message }; }
  }

  async register(user: Omit<User, 'id'>): Promise<{ success: boolean, error?: string }> {
    try {
      const newId = `user-${Date.now()}`;
      const { error } = await this.supabase.from('users').insert({ id: newId, username: user.username, full_name: user.fullName, role: user.role, password: user.password, permissions: user.permissions, reworker_status: 'OFFLINE' });
      return { success: !error, error: error?.message };
    } catch (e: any) { return { success: false, error: e.message }; }
  }

  async getUsers(): Promise<User[]> {
    const { data, error } = await this.supabase.from('users').select('*').order('full_name');
    if (error) throw error;
    return (data || []).map(this.mapUser.bind(this));
  }

  async updateUser(user: User): Promise<void> {
    const { error } = await this.supabase.from('users').update({ full_name: user.fullName, role: user.role, photo_url: user.photoUrl, permissions: user.permissions, reworker_status: user.reworkerStatus }).eq('id', user.id);
    if (error) throw error;
  }

  async updateUserStatus(username: string, status: string): Promise<void> {
    const { error } = await this.supabase.from('users').update({ reworker_status: status }).eq('username', username);
    if (error) throw error;
  }

  async deleteUser(userId: string): Promise<void> { 
    const { error } = await this.supabase.from('users').delete().eq('id', userId); 
    if (error) throw error;
  }

  async getSpots(area?: 'BOX_REPAIR' | 'PARKING'): Promise<ParkingSpot[]> {
    let query = this.supabase.from('parking_spots').select('*');
    if (area) query = query.eq('area', area);
    const { data, error } = await query.order('lane').order('number');
    if (error) throw error;
    return (data || []).map(this.mapSpot.bind(this));
  }

  async updateSpot(spotId: string, updates: Partial<ParkingSpot>): Promise<void> {
    const dbUpdates: any = {};
    if (updates.vin !== undefined) dbUpdates.vin = updates.vin;
    if (updates.allocatedBy !== undefined) dbUpdates.allocated_by = updates.allocatedBy;
    if (updates.allocatedAt !== undefined) dbUpdates.allocated_at = updates.allocatedAt;
    if (updates.shop !== undefined) dbUpdates.shop = updates.shop;
    if (updates.waitingParts !== undefined) dbUpdates.waiting_parts = updates.waitingParts;
    if (updates.priority !== undefined) dbUpdates.priority = updates.priority;
    if (updates.priorityComment !== undefined) dbUpdates.priority_comment = updates.priorityComment;
    if (updates.reallocationReason !== undefined) dbUpdates.reallocation_reason = updates.reallocationReason;
    if (updates.callQuality !== undefined) dbUpdates.call_quality = updates.callQuality;
    if (updates.observations !== undefined) dbUpdates.observations = updates.observations;
    if (updates.missingParts !== undefined) dbUpdates.missing_parts = updates.missingParts;
    if (updates.qualityCallCount !== undefined) dbUpdates.quality_call_count = updates.qualityCallCount;
    if (updates.missingPartsFinalized !== undefined) dbUpdates.missing_parts_finalized = updates.missingPartsFinalized;
    
    const { error } = await this.supabase.from('parking_spots').update(dbUpdates).eq('id', spotId);
    if (error) {
      console.error("Supabase updateSpot error:", error);
      throw error;
    }
  }

  async moveCar(sourceSpotId: string, targetSpotId: string, user: string): Promise<void> {
    const { data: source, error: sErr } = await this.supabase.from('parking_spots').select('*').eq('id', sourceSpotId).single();
    if (sErr) throw sErr;
    const { data: target, error: tErr } = await this.supabase.from('parking_spots').select('*').eq('id', targetSpotId).single();
    if (tErr) throw tErr;

    if (!source || !target || !source.vin) throw new Error("Invalid move source or target.");
    if (target.vin) throw new Error("Target spot already occupied.");

    await this.supabase.from('parking_spots').update({
      vin: source.vin,
      allocated_at: source.allocated_at,
      allocated_by: source.allocated_by,
      shop: source.shop,
      waiting_parts: source.waiting_parts,
      priority: source.priority,
      priority_comment: source.priority_comment,
      call_quality: source.call_quality,
      quality_call_count: source.quality_call_count,
      observations: source.observations,
      missing_parts: source.missing_parts,
      missing_parts_finalized: source.missing_parts_finalized
    }).eq('id', targetSpotId);

    await this.supabase.from('parking_spots').update({
      vin: null, allocated_at: null, allocated_by: null, shop: null, waiting_parts: false, priority: false, call_quality: false, quality_call_count: 0, observations: null, missing_parts: null, missing_parts_finalized: false
    }).eq('id', sourceSpotId);

    await this.logHistory(source.vin, 'REALLOCATION', user, `Moved from ${sourceSpotId} to ${targetSpotId}`, source.area);
  }

  async addNewLane(area: 'BOX_REPAIR' | 'PARKING', lane: string, count: number): Promise<void> {
    const inserts = Array.from({ length: count }, (_, i) => ({
      id: `${area}-${lane}-${i + 1}`,
      lane: lane,
      number: i + 1,
      area: area
    }));
    const { error } = await this.supabase.from('parking_spots').insert(inserts);
    if (error) throw error;
  }

  async addSpotToLane(area: 'BOX_REPAIR' | 'PARKING', lane: string): Promise<void> {
    const { data } = await this.supabase.from('parking_spots').select('number').eq('area', area).eq('lane', lane).order('number', { ascending: false }).limit(1);
    const nextNum = (data?.[0]?.number || 0) + 1;
    const { error } = await this.supabase.from('parking_spots').insert({ id: `${area}-${lane}-${nextNum}`, lane, number: nextNum, area });
    if (error) throw error;
  }

  async removeSpotFromLane(area: 'BOX_REPAIR' | 'PARKING', lane: string): Promise<void> {
    const { data } = await this.supabase.from('parking_spots').select('*').eq('area', area).eq('lane', lane).order('number', { ascending: false }).limit(1);
    if (data?.[0]) {
      const { error } = await this.supabase.from('parking_spots').delete().eq('id', data[0].id);
      if (error) throw error;
    }
  }

  async deleteLane(area: 'BOX_REPAIR' | 'PARKING', lane: string): Promise<void> {
    const { error } = await this.supabase.from('parking_spots').delete().eq('area', area).eq('lane', lane);
    if (error) throw error;
  }

  async renameLane(area: 'BOX_REPAIR' | 'PARKING', oldLane: string, newLane: string): Promise<void> {
    const { data } = await this.supabase.from('parking_spots').select('*').eq('area', area).eq('lane', oldLane);
    if (!data) return;
    for (const spot of data) {
      const newId = `${area}-${newLane}-${spot.number}`;
      const { error } = await this.supabase.from('parking_spots').update({ lane: newLane, id: newId }).eq('id', spot.id);
      if (error) throw error;
    }
  }

  async getRequests(): Promise<RequestPart[]> {
    const { data, error } = await this.supabase.from('part_requests').select('*').order('requested_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(this.mapRequest.bind(this));
  }

  async addRequest(req: RequestPart): Promise<void> {
    const { error } = await this.supabase.from('part_requests').insert({ id: req.id, vin: req.vin, line: req.line, part_number: req.partNumber, part_name: req.partName, quantity: req.quantity, reason: req.reason, requester: req.requester, requested_at: req.requestedAt, status: req.status, type: req.type, color: req.color });
    if (error) throw error;
  }

  async updateRequest(id: string, updates: Partial<RequestPart>): Promise<void> {
    const dbUpdates: any = {};
    if (updates.status) {
      dbUpdates.status = updates.status;
      if (updates.status === 'RECEIVED') dbUpdates.received_at = new Date().toISOString();
      else if (updates.status === 'APPROVED') dbUpdates.approved_at = new Date().toISOString();
      else if (updates.status === 'REJECTED') dbUpdates.rejected_at = new Date().toISOString();
    }
    if (updates.rejectionReason !== undefined) dbUpdates.rejection_reason = updates.rejectionReason;
    if (updates.lotNumber !== undefined) dbUpdates.lot_number = updates.lotNumber;
    if (updates.processedBy !== undefined) dbUpdates.processed_by = updates.processedBy;
    if (updates.withdrawalBatch !== undefined) dbUpdates.withdrawal_batch = updates.withdrawalBatch;
    if (updates.withdrawalCase !== undefined) dbUpdates.withdrawal_case = updates.withdrawalCase;
    
    const { error } = await this.supabase.from('part_requests').update(dbUpdates).eq('id', id);
    if (error) throw error;
  }

  async getLineMessages(): Promise<LineMessage[]> {
    const { data, error } = await this.supabase.from('line_messages').select('*');
    if (error) throw error;
    return (data || []).map(r => ({ line: r.line as any, message: r.message, expiresAt: r.expires_at }));
  }

  async setLineMessage(line: 'B-Line' | 'P-Line', message: string, durationMinutes: number | null = null): Promise<void> {
    let expiresAt: string | null = null;
    if (durationMinutes && durationMinutes > 0) expiresAt = new Date(Date.now() + durationMinutes * 60000).toISOString();
    const { error } = await this.supabase.from('line_messages').upsert({ line, message, expires_at: expiresAt, updated_at: new Date().toISOString() });
    if (error) throw error;
  }

  async getVehicles(): Promise<Vehicle[]> {
    const { data, error } = await this.supabase.from('vehicles').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(v => this.mapVehicle(v));
  }

  async addVehicle(vehicle: Vehicle): Promise<void> {
    const { error } = await this.supabase.from('vehicles').insert({ 
      vin: vehicle.vin.trim().toUpperCase(), 
      model: vehicle.model, 
      color: vehicle.color, 
      origin: vehicle.origin, 
      destination: vehicle.destination, 
      status: vehicle.status, 
      missing_parts: vehicle.missingParts, 
      observations: vehicle.observations, 
      created_at: vehicle.createdAt, 
      created_by: vehicle.createdBy,
      responsibles: JSON.stringify(vehicle.responsibles || [])
    });
    if (error) throw new Error(error.message);
  }

  async updateVehicle(vin: string, updates: Partial<Vehicle>): Promise<void> {
    const dbUpdates: any = {};
    if (updates.model !== undefined) dbUpdates.model = updates.model;
    if (updates.color !== undefined) dbUpdates.color = updates.color;
    if (updates.origin !== undefined) dbUpdates.origin = updates.origin;
    if (updates.destination !== undefined) dbUpdates.destination = updates.destination;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.missingParts !== undefined) dbUpdates.missing_parts = updates.missingParts;
    if (updates.observations !== undefined) dbUpdates.observations = updates.observations;
    if (updates.responsibles !== undefined) dbUpdates.responsibles = JSON.stringify(updates.responsibles);
    if (updates.finishedAt !== undefined) dbUpdates.finished_at = updates.finishedAt;
    
    const cleanVin = vin.trim().toUpperCase();
    const { error } = await this.supabase.from('vehicles').update(dbUpdates).eq('vin', cleanVin);
    if (error) throw new Error(error.message);
  }

  async getReworks(): Promise<ReworkSession[]> {
    const { data: sessions, error: sErr } = await this.supabase.from('rework_sessions').select('*').order('start_time', { ascending: false });
    if (sErr) throw sErr;
    const results: ReworkSession[] = [];
    for(const s of (sessions || [])) {
        const { data: mats, error: mErr } = await this.supabase.from('rework_materials').select('*').eq('session_id', s.id);
        if (mErr) throw mErr;
        results.push({ id: s.id.toString(), vin: s.vin, user: s.user_name, startTime: s.start_time, endTime: s.end_time, status: s.status as any, defectsCount: s.defects_count, shop: s.shop, observations: s.observations, notFinishedReason: s.not_finished_reason, materials: (mats || []).map(m => ({ name: m.name, qty: m.qty })), durationMins: s.duration_mins });
    }
    return results;
  }

  async addRework(session: ReworkSession): Promise<ReworkSession> {
    const { data, error } = await this.supabase.from('rework_sessions').insert({ vin: session.vin, user_name: session.user, start_time: session.startTime, end_time: session.endTime, status: session.status, defects_count: session.defectsCount, shop: session.shop, observations: session.observations, not_finished_reason: session.notFinishedReason }).select().single();
    if (error) throw error;
    if (data && session.materials.length > 0) {
      const { error: mErr } = await this.supabase.from('rework_materials').insert(session.materials.map(m => ({ session_id: data.id, name: m.name, qty: m.qty })));
      if (mErr) throw mErr;
    }
    return { ...session, id: data.id.toString() };
  }

  async updateRework(sessionId: string, updates: Partial<ReworkSession>): Promise<void> {
    const dbUpdates: any = {};
    if (updates.status) dbUpdates.status = updates.status;
    if (updates.endTime) dbUpdates.end_time = updates.endTime;
    if (updates.observations !== undefined) dbUpdates.observations = updates.observations;
    if (updates.defectsCount !== undefined) dbUpdates.defects_count = updates.defectsCount;
    if (updates.durationMins !== undefined) dbUpdates.duration_mins = updates.durationMins;
    const { error } = await this.supabase.from('rework_sessions').update(dbUpdates).eq('id', sessionId);
    if (error) throw error;
  }

  async getBatches(): Promise<ProductionBatch[]> {
    const { data, error } = await this.supabase.from('production_batches').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(b => {
      let parsedColors = b.colors;
      if (typeof b.colors === 'string') {
        try { 
          const decoded = atob(b.colors);
          parsedColors = JSON.parse(decoded); 
        } catch(e) { 
          try { parsedColors = JSON.parse(b.colors); } catch(e2) { parsedColors = {}; }
        }
      }
      return { id: b.id, name: b.name, line: b.line as any, totalQty: b.total_qty, models: b.models, colors: parsedColors, status: b.status as any, createdAt: b.created_at, completedAt: b.completed_at };
    });
  }

  async addBatch(batch: ProductionBatch): Promise<void> {
    if (batch.status === 'ACTIVE') {
      await this.supabase.from('production_batches').update({ status: 'COMPLETED', completed_at: new Date().toISOString() }).eq('line', batch.line).eq('status', 'ACTIVE');
    }
    const colorsData = btoa(JSON.stringify(batch.colors));
    const { error } = await this.supabase.from('production_batches').insert({ id: batch.id, name: batch.name, line: batch.line, total_qty: batch.totalQty, models: batch.models, colors: colorsData, status: batch.status, created_at: batch.createdAt });
    if (error) throw error;
  }

  async updateBatch(id: string, updates: Partial<ProductionBatch>): Promise<void> {
    const dbUpdates: any = {};
    if (updates.name) dbUpdates.name = updates.name;
    if (updates.status) dbUpdates.status = updates.status;
    if (updates.models) dbUpdates.models = updates.models;
    if (updates.colors) dbUpdates.colors = btoa(JSON.stringify(updates.colors));
    if (updates.totalQty) dbUpdates.total_qty = updates.totalQty;
    if (updates.completedAt) dbUpdates.completed_at = updates.completedAt;
    
    const { error } = await this.supabase.from('production_batches').update(dbUpdates).eq('id', id);
    if (error) throw error;
  }

  async decrementBatchQty(batchId: string, color: string): Promise<void> {
    const batches = await this.getBatches();
    const batch = batches.find(b => b.id === batchId);
    if (!batch) return;
    
    const colors = { ...batch.colors };
    if (colors[color] > 0) {
      colors[color]--;
      const newTotal = (Object.values(colors) as number[]).reduce((a, b) => a + b, 0);
      const isCompleted = newTotal === 0;
      const updates: any = { colors: btoa(JSON.stringify(colors)), total_qty: newTotal, status: isCompleted ? 'COMPLETED' : batch.status };
      if(isCompleted) updates.completed_at = new Date().toISOString();
      const { error } = await this.supabase.from('production_batches').update(updates).eq('id', batchId);
      if (error) throw error;
    }
  }

  async getHistory(): Promise<HistoryLog[]> {
    const { data, error } = await this.supabase.from('history_logs').select('*').order('date', { ascending: false }).limit(1000);
    if (error) throw error;
    return (data || []).map(r => ({ id: r.id.toString(), date: r.date, vin: r.vin, action: r.action, user: r.user_name, details: r.details, category: r.category as any }));
  }

  async logHistory(vin: string, action: string, user: string, details: string, category: HistoryCategory): Promise<void> {
    const { error } = await this.supabase.from('history_logs').insert({ vin: vin.trim().toUpperCase(), action, user_name: user, details, category, date: new Date().toISOString() });
    if (error) throw error;
  }

  async getMessages(): Promise<ChatMessage[]> {
    const { data, error } = await this.supabase.from('chat_messages').select('*').order('created_at', { ascending: true }).limit(50);
    if (error) throw error;
    return (data || []).map(r => ({ 
      id: r.id.toString(), 
      userId: r.user_id, 
      userName: r.user_name, 
      userPhoto: r.user_photo, 
      recipientId: r.recipient_id, 
      text: r.text, 
      timestamp: r.created_at 
    }));
  }

  async sendMessage(user: User, text: string, recipientId?: string): Promise<void> {
    const { error } = await this.supabase.from('chat_messages').insert({ user_id: user.id, user_name: user.fullName, user_photo: user.photoUrl, recipient_id: recipientId, text });
    if (error) throw error;
  }

  exportData(data: any[], filename: string) {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
  }
}

export const db = new SupabaseService();
