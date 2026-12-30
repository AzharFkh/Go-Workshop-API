package models

import "gorm.io/gorm"

const (
	StatusMenungguKonfirmasi = "menunggu_konfirmasi"
	StatusAntre              = "antre"
	StatusDikerjakan         = "dikerjakan"
	StatusSelesai            = "selesai"
	StatusSiapDiambil        = "siap_diambil"
	StatusDitolak            = "ditolak"
)

type ServiceRequest struct {
	gorm.Model

	VehicleID      uint    `json:"vehicle_id" gorm:"index"`
	PlateNum       string  `json:"plate_num" gorm:"index"`
	ServiceType    string  `json:"service_type"`
	Complaint      string  `json:"complaint"`
	WhatsappNumber string  `json:"whatsapp_number"`
	ScheduledDate  string  `json:"scheduled_date"`
	ScheduledTime  string  `json:"scheduled_time"`
	CurrentKM      int     `json:"current_km"`
	Status         string  `json:"status" gorm:"default:'menunggu_konfirmasi'"`
	Vehicle        Vehicle `json:"vehicle" gorm:"foreignKey:VehicleID"`
}
