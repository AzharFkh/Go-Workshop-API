package dto

import "go_bengkel/internal/models"

type DataServiceResponse struct {
	ID        uint   `json:"id"`
	VehicleID uint   `json:"vehicle_id"`
	PartName  string `json:"part_name"`
	Amount    int16  `json:"amount"`
	CreatedAt string `json:"created_at"`
}

func ToDataServiceResponse(dataService models.DataService) DataServiceResponse {
	createdAt := ""
	if !dataService.CreatedAt.IsZero() {
		createdAt = dataService.CreatedAt.Format("2006-01-02")
	}
	return DataServiceResponse{
		ID:        dataService.ID,
		VehicleID: dataService.VehicleID,
		PartName:  dataService.PartName,
		Amount:    dataService.Amount,
		CreatedAt: createdAt,
	}
}

func ToDataServiceResponses(dataServices []models.DataService) []DataServiceResponse {
	responses := make([]DataServiceResponse, 0, len(dataServices))

	for _, dataService := range dataServices {
		responses = append(responses, ToDataServiceResponse(dataService))
	}
	return responses
}
