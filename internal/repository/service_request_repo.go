package repository

import (
	"go_bengkel/internal/models"

	"gorm.io/gorm"
)

type ServiceRequestRepository interface {
	Create(req *models.ServiceRequest) error
	FindActiveByPlate(plate string) (*models.ServiceRequest, error)
	FindLatestByPlate(plate string) (*models.ServiceRequest, error)
	FindAll(status string) ([]models.ServiceRequest, error)
	FindByVehicleID(vehicleID uint) ([]models.ServiceRequest, error)
	FindByID(id uint) (*models.ServiceRequest, error)
	Update(req *models.ServiceRequest) error
}

type serviceRequestRepository struct {
	db *gorm.DB
}

func NewServiceRequestRepository(db *gorm.DB) ServiceRequestRepository {
	return &serviceRequestRepository{db}
}

func (r *serviceRequestRepository) Create(req *models.ServiceRequest) error {
	return r.db.Create(req).Error
}

func (r *serviceRequestRepository) FindActiveByPlate(plate string) (*models.ServiceRequest, error) {
	var item models.ServiceRequest
	activeStatuses := []string{
		models.StatusMenungguKonfirmasi,
		models.StatusAntre,
		models.StatusDikerjakan,
	}
	err := r.db.Preload("Vehicle").
		Where("UPPER(REPLACE(plate_num, ' ', '')) = ? AND status IN ?", plate, activeStatuses).
		Order("id desc").
		First(&item).Error
	if err != nil {
		return nil, err
	}
	return &item, nil
}

func (r *serviceRequestRepository) FindLatestByPlate(plate string) (*models.ServiceRequest, error) {
	var item models.ServiceRequest
	err := r.db.Preload("Vehicle").
		Where("UPPER(REPLACE(plate_num, ' ', '')) = ?", plate).
		Order("id desc").
		First(&item).Error
	if err != nil {
		return nil, err
	}
	return &item, nil
}

func (r *serviceRequestRepository) FindAll(status string) ([]models.ServiceRequest, error) {
	var items []models.ServiceRequest
	query := r.db.Preload("Vehicle").Order("id desc")
	if status != "" {
		query = query.Where("status = ?", status)
	}
	if err := query.Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}

func (r *serviceRequestRepository) FindByVehicleID(vehicleID uint) ([]models.ServiceRequest, error) {
	var items []models.ServiceRequest
	if err := r.db.Preload("Vehicle").Where("vehicle_id = ?", vehicleID).Order("id desc").Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}

func (r *serviceRequestRepository) FindByID(id uint) (*models.ServiceRequest, error) {
	var item models.ServiceRequest
	if err := r.db.Preload("Vehicle").First(&item, id).Error; err != nil {
		return nil, err
	}
	return &item, nil
}

func (r *serviceRequestRepository) Update(req *models.ServiceRequest) error {
	return r.db.Save(req).Error
}
