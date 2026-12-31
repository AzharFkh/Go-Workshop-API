package services

import (
	"errors"
	"fmt"
	"go_bengkel/internal/dto"
	"go_bengkel/internal/models"
	"go_bengkel/internal/repository"
	"strings"
	"time"
)

var (
	ErrPlateNotFound       = errors.New("plat nomor belum terdaftar di sistem bengkel")
	ErrActiveBookingExists = errors.New("plat nomor ini masih memiliki pengajuan servis aktif")
	ErrPlateAlreadyExists  = errors.New("plat nomor sudah terdaftar")
	ErrInvalidBookingInput = errors.New("input pengajuan servis tidak valid")
)

type ServiceRequestService interface {
	CheckPlate(plate string) (*dto.PublicVehicleCheckResponse, error)
	CreateRequest(req dto.CreateServiceRequestDTO) (*models.ServiceRequest, error)
	TrackByPlate(plate string) (*models.ServiceRequest, error)
	ListAll(status string) ([]models.ServiceRequest, error)
	AdminListByVehicle(vehicleID uint) ([]models.ServiceRequest, error)
	UserListByVehicle(userID uint, vehicleID uint) ([]models.ServiceRequest, error)
	UpdateStatus(id uint, status string) (*models.ServiceRequest, error)
	AdminCreateVehicle(req dto.AdminCreateVehicleDTO) (*models.Vehicle, error)
	AdminListVehicles() ([]models.Vehicle, error)
}

type serviceRequestService struct {
	repo        repository.ServiceRequestRepository
	vehicleRepo repository.VehicleRepository
}

func NewServiceRequestService(
	repo repository.ServiceRequestRepository,
	vehicleRepo repository.VehicleRepository,
) ServiceRequestService {
	return &serviceRequestService{
		repo:        repo,
		vehicleRepo: vehicleRepo,
	}
}

func normalizePlate(plate string) string {
	return strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(plate), " ", ""))
}

func normalizeWA(raw string) string {
	var digits strings.Builder
	for _, r := range raw {
		if r >= '0' && r <= '9' {
			digits.WriteRune(r)
		}
	}
	s := digits.String()
	s = strings.TrimPrefix(s, "62")
	s = strings.TrimPrefix(s, "0")
	if s == "" {
		return ""
	}
	return "+62" + s
}

func wibNow() time.Time {
	wib := time.FixedZone("WIB", 7*3600)
	return time.Now().In(wib)
}

func (s *serviceRequestService) CheckPlate(plate string) (*dto.PublicVehicleCheckResponse, error) {
	cleanPlate := normalizePlate(plate)
	if cleanPlate == "" {
		return nil, fmt.Errorf("%w: plat nomor wajib diisi", ErrInvalidBookingInput)
	}

	vehicle, err := s.vehicleRepo.FindByPlateNum(cleanPlate)
	if err != nil {
		return nil, ErrPlateNotFound
	}

	if active, err := s.repo.FindActiveByPlate(cleanPlate); err == nil && active != nil {
		return nil, fmt.Errorf("%w (%s)", ErrActiveBookingExists, active.Status)
	}

	return &dto.PublicVehicleCheckResponse{
		PlateNum:    vehicle.PlateNum,
		VehicleType: vehicle.Vehicle_Type,
		Range:       vehicle.Range,
	}, nil
}

func (s *serviceRequestService) CreateRequest(req dto.CreateServiceRequestDTO) (*models.ServiceRequest, error) {
	cleanPlate := normalizePlate(req.PlateNum)
	vehicle, err := s.vehicleRepo.FindByPlateNum(cleanPlate)
	if err != nil {
		return nil, ErrPlateNotFound
	}

	if active, err := s.repo.FindActiveByPlate(cleanPlate); err == nil && active != nil {
		return nil, ErrActiveBookingExists
	}

	// Validasi jenis servis
	switch req.ServiceType {
	case "Servis Ringan", "Servis Besar", "Lainnya":
	default:
		return nil, fmt.Errorf("%w: jenis servis harus Servis Ringan, Servis Besar, atau Lainnya", ErrInvalidBookingInput)
	}

	// Validasi nomor WA
	wa := normalizeWA(req.WhatsappNumber)
	if len(wa) < 10 {
		return nil, fmt.Errorf("%w: nomor WhatsApp tidak valid", ErrInvalidBookingInput)
	}

	// Validasi tanggal kedatangan >= hari ini (WIB)
	now := wibNow()
	todayStr := now.Format("2006-01-02")
	parsedDate, err := time.Parse("2006-01-02", req.ScheduledDate)
	if err != nil {
		return nil, fmt.Errorf("%w: format tanggal harus YYYY-MM-DD", ErrInvalidBookingInput)
	}
	if parsedDate.Format("2006-01-02") < todayStr {
		return nil, fmt.Errorf("%w: tanggal kedatangan tidak boleh sebelum hari ini", ErrInvalidBookingInput)
	}

	// Validasi jam kedatangan format 24-jam antara 09:00 s/d 16:00
	parsedTime, err := time.Parse("15:04", req.ScheduledTime)
	if err != nil {
		return nil, fmt.Errorf("%w: format jam harus 24-jam HH:MM", ErrInvalidBookingInput)
	}
	minutes := parsedTime.Hour()*60 + parsedTime.Minute()
	if minutes < 9*60 || minutes > 16*60 {
		return nil, fmt.Errorf("%w: jam kedatangan harus antara 09:00 sampai 16:00", ErrInvalidBookingInput)
	}
	if parsedDate.Format("2006-01-02") == todayStr {
		nowMinutes := now.Hour()*60 + now.Minute()
		if minutes < nowMinutes {
			return nil, fmt.Errorf("%w: jam kedatangan hari ini sudah terlewat", ErrInvalidBookingInput)
		}
	}

	item := &models.ServiceRequest{
		VehicleID:      vehicle.ID,
		PlateNum:       cleanPlate,
		ServiceType:    req.ServiceType,
		Complaint:      strings.TrimSpace(req.Complaint), // Opsional
		WhatsappNumber: wa,
		ScheduledDate:  req.ScheduledDate,
		ScheduledTime:  req.ScheduledTime,
		CurrentKM:      req.CurrentKM,
		Status:         models.StatusMenungguKonfirmasi,
	}

	if err := s.repo.Create(item); err != nil {
		return nil, err
	}
	item.Vehicle = *vehicle
	return item, nil
}

func (s *serviceRequestService) TrackByPlate(plate string) (*models.ServiceRequest, error) {
	cleanPlate := normalizePlate(plate)
	if cleanPlate == "" {
		return nil, fmt.Errorf("%w: plat nomor wajib diisi", ErrInvalidBookingInput)
	}
	item, err := s.repo.FindLatestByPlate(cleanPlate)
	if err != nil {
		return nil, errors.New("belum ada pengajuan servis untuk plat nomor ini")
	}
	return item, nil
}

func (s *serviceRequestService) ListAll(status string) ([]models.ServiceRequest, error) {
	return s.repo.FindAll(status)
}

func (s *serviceRequestService) UpdateStatus(id uint, status string) (*models.ServiceRequest, error) {
	switch status {
	case models.StatusMenungguKonfirmasi,
		models.StatusAntre,
		models.StatusDikerjakan,
		models.StatusSelesai,
		models.StatusSiapDiambil,
		models.StatusDitolak:
	default:
		return nil, fmt.Errorf("%w: status tidak valid", ErrInvalidBookingInput)
	}

	item, err := s.repo.FindByID(id)
	if err != nil {
		return nil, err
	}
	item.Status = status
	if err := s.repo.Update(item); err != nil {
		return nil, err
	}
	return item, nil
}

func (s *serviceRequestService) AdminCreateVehicle(req dto.AdminCreateVehicleDTO) (*models.Vehicle, error) {
	cleanPlate := normalizePlate(req.PlateNum)
	if cleanPlate == "" {
		return nil, fmt.Errorf("%w: plat nomor wajib diisi", ErrInvalidBookingInput)
	}
	if req.VehicleType != "Motor" && req.VehicleType != "Mobil" {
		return nil, fmt.Errorf("%w: tipe kendaraan harus Motor atau Mobil", ErrInvalidBookingInput)
	}
	if existing, err := s.vehicleRepo.FindByPlateNum(cleanPlate); err == nil && existing != nil {
		return nil, ErrPlateAlreadyExists
	}

	v := &models.Vehicle{
		PlateNum:     cleanPlate,
		Vehicle_Type: req.VehicleType,
		Range:        req.Range,
	}
	if err := s.vehicleRepo.Create(v); err != nil {
		return nil, err
	}
	return v, nil
}

func (s *serviceRequestService) AdminListVehicles() ([]models.Vehicle, error) {
	return s.vehicleRepo.FindAllAdmin()
}

func (s *serviceRequestService) AdminListByVehicle(vehicleID uint) ([]models.ServiceRequest, error) {
	return s.repo.FindByVehicleID(vehicleID)
}

func (s *serviceRequestService) UserListByVehicle(userID uint, vehicleID uint) ([]models.ServiceRequest, error) {
	owned, err := s.vehicleRepo.CheckOwnership(userID, vehicleID)
	if err != nil {
		return nil, err
	}
	if !owned {
		return nil, errors.New("vehicle not found or unauthorized")
	}
	return s.repo.FindByVehicleID(vehicleID)
}
