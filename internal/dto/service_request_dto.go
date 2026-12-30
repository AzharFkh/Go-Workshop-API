package dto

import "go_bengkel/internal/models"

type CreateServiceRequestDTO struct {
	PlateNum       string `json:"plate_num" binding:"required"`
	ServiceType    string `json:"service_type" binding:"required"`
	WhatsappNumber string `json:"whatsapp_number" binding:"required"`
	ScheduledDate  string `json:"scheduled_date" binding:"required"`
	ScheduledTime  string `json:"scheduled_time" binding:"required"`
	CurrentKM      int    `json:"current_km" binding:"min=0"`
	Complaint      string `json:"complaint"` // Opsional
}

type UpdateServiceStatusDTO struct {
	Status string `json:"status" binding:"required"`
}

type AdminCreateVehicleDTO struct {
	PlateNum    string `json:"plate_num" binding:"required"`
	VehicleType string `json:"vehicle_type" binding:"required"`
	Range       int    `json:"range" binding:"min=0"`
}

type PublicVehicleCheckResponse struct {
	PlateNum    string `json:"plate_num"`
	VehicleType string `json:"vehicle_type"`
	Range       int    `json:"range"`
}

type ServiceRequestResponse struct {
	ID             uint   `json:"id"`
	VehicleID      uint   `json:"vehicle_id"`
	PlateNum       string `json:"plate_num"`
	VehicleType    string `json:"vehicle_type"`
	ServiceType    string `json:"service_type"`
	Complaint      string `json:"complaint"`
	WhatsappNumber string `json:"whatsapp_number"`
	ScheduledDate  string `json:"scheduled_date"`
	ScheduledTime  string `json:"scheduled_time"`
	CurrentKM      int    `json:"current_km"`
	Status         string `json:"status"`
}

func ToServiceRequestResponse(r models.ServiceRequest) ServiceRequestResponse {
	return ServiceRequestResponse{
		ID:             r.ID,
		VehicleID:      r.VehicleID,
		PlateNum:       r.PlateNum,
		VehicleType:    r.Vehicle.Vehicle_Type,
		ServiceType:    r.ServiceType,
		Complaint:      r.Complaint,
		WhatsappNumber: r.WhatsappNumber,
		ScheduledDate:  r.ScheduledDate,
		ScheduledTime:  r.ScheduledTime,
		CurrentKM:      r.CurrentKM,
		Status:         r.Status,
	}
}

func ToServiceRequestResponses(list []models.ServiceRequest) []ServiceRequestResponse {
	res := make([]ServiceRequestResponse, 0, len(list))
	for _, item := range list {
		res = append(res, ToServiceRequestResponse(item))
	}
	return res
}
