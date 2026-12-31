package handlers

import (
	"errors"
	"go_bengkel/internal/dto"
	"go_bengkel/internal/services"
	"log"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type ServiceRequestHandler struct {
	service services.ServiceRequestService
}

func NewServiceRequestHandler(service services.ServiceRequestService) *ServiceRequestHandler {
	return &ServiceRequestHandler{service}
}

func (h *ServiceRequestHandler) CheckPlate(c *gin.Context) {
	plate := c.Query("plate")
	res, err := h.service.CheckPlate(plate)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrPlateNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, services.ErrActiveBookingExists):
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		default:
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		}
		return
	}
	c.JSON(http.StatusOK, res)
}

func (h *ServiceRequestHandler) CreateRequest(c *gin.Context) {
	var req dto.CreateServiceRequestDTO
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	item, err := h.service.CreateRequest(req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrPlateNotFound):
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case errors.Is(err, services.ErrActiveBookingExists):
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		case errors.Is(err, services.ErrInvalidBookingInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		default:
			log.Printf("[CreateRequest] internal error: %v", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "terjadi kesalahan pada server"})
		}
		return
	}
	c.JSON(http.StatusCreated, dto.ToServiceRequestResponse(*item))
}

func (h *ServiceRequestHandler) TrackByPlate(c *gin.Context) {
	plate := c.Query("plate")
	item, err := h.service.TrackByPlate(plate)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, dto.ToServiceRequestResponse(*item))
}

func (h *ServiceRequestHandler) ListAll(c *gin.Context) {
	status := c.Query("status")
	items, err := h.service.ListAll(status)
	if err != nil {
		log.Printf("[ListAll] internal error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "terjadi kesalahan pada server"})
		return
	}
	c.JSON(http.StatusOK, dto.ToServiceRequestResponses(items))
}

func (h *ServiceRequestHandler) UpdateStatus(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return
	}
	var req dto.UpdateServiceStatusDTO
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	item, err := h.service.UpdateStatus(uint(id), req.Status)
	if err != nil {
		if errors.Is(err, services.ErrInvalidBookingInput) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, dto.ToServiceRequestResponse(*item))
}

func (h *ServiceRequestHandler) AdminCreateVehicle(c *gin.Context) {
	var req dto.AdminCreateVehicleDTO
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	v, err := h.service.AdminCreateVehicle(req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrPlateAlreadyExists):
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		case errors.Is(err, services.ErrInvalidBookingInput):
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		default:
			log.Printf("[CreateRequest] internal error: %v", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "terjadi kesalahan pada server"})
		}
		return
	}
	c.JSON(http.StatusCreated, v)
}

func (h *ServiceRequestHandler) AdminListVehicles(c *gin.Context) {
	items, err := h.service.AdminListVehicles()
	if err != nil {
		log.Printf("[AdminListVehicles] internal error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "terjadi kesalahan pada server"})
		return
	}
	c.JSON(http.StatusOK, dto.ToAdminVehicleResponses(items))
}

func (h *ServiceRequestHandler) AdminListByVehicle(c *gin.Context) {
	vehicleID, err := strconv.ParseUint(c.Param("vehicle_id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid vehicle_id"})
		return
	}
	items, err := h.service.AdminListByVehicle(uint(vehicleID))
	if err != nil {
		log.Printf("[AdminListByVehicle] internal error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "terjadi kesalahan pada server"})
		return
	}
	c.JSON(http.StatusOK, dto.ToServiceRequestResponses(items))
}

func (h *ServiceRequestHandler) UserListByVehicle(c *gin.Context) {
	userIDRaw, exists := c.Get("userID")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}
	vehicleID, err := strconv.ParseUint(c.Param("vehicle_id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid vehicle_id"})
		return
	}
	items, err := h.service.UserListByVehicle(userIDRaw.(uint), uint(vehicleID))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, dto.ToServiceRequestResponses(items))
}
