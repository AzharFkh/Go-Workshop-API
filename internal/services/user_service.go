package services

import (
	"errors"
	"go_bengkel/internal/dto"
	"go_bengkel/internal/models"
	"go_bengkel/internal/repository"
	"go_bengkel/internal/utils"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

var ErrPlateNotRegistered = errors.New("plat nomor belum terdaftar, hubungi Admin via WhatsApp terlebih dahulu")

type UserService interface {
	CreateUser(req dto.UserRegister) (*models.User, error)
	GetUsers(page int, limit int) (utils.PaginatedResult[models.User], error)
	GetUserByID(id uint) (*models.User, error)
	DeleteUserByID(id uint) error
	Login(req dto.UserLogin) (string, *models.User, error)
	ChangePassword(id uint, req dto.ChangePasswordRequest) error
}

type userService struct {
	repo        repository.UserRepository
	roleRepo    repository.RoleRepository // for RBAC
	vehicleRepo repository.VehicleRepository
}

// constructor

func NewUserService(
	repo repository.UserRepository,
	roleRepo repository.RoleRepository,
	vehicleRepo repository.VehicleRepository,
) UserService {
	return &userService{
		repo:        repo,
		roleRepo:    roleRepo,
		vehicleRepo: vehicleRepo,
	}
}

// login

func (s *userService) Login(req dto.UserLogin) (string, *models.User, error) {
	user, err := s.repo.FindByEmail(req.Email)

	if err != nil {
		return "", nil, errors.New("invalid email or password")
	}

	err = bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password))
	if err != nil {
		return "", nil, errors.New("invalid email or password")
	}

	// payload bisa ditambah
	token, err := utils.GenerateToken(utils.TokenPayload{
		UserID: user.ID,
		Role:   user.Role.Name,
	})
	if err != nil {
		return "", nil, err
	}

	return token, user, nil
}

// create user

func (s *userService) CreateUser(req dto.UserRegister) (*models.User, error) {
	normalizedPlate := strings.ToUpper(strings.ReplaceAll(req.PlateNum, " ", ""))
	vehicle, err := s.vehicleRepo.FindByPlateNum(normalizedPlate)
	if err != nil {
		return nil, ErrPlateNotRegistered
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)

	if err != nil {
		return nil, err
	}

	// find default Role
	role, err := s.roleRepo.FindByName("user") // set default as user

	if err != nil {
		return nil, err
	}

	// masukan password ke req
	user := models.User{
		Name:     req.Name,
		Email:    req.Email,
		Password: string(hashedPassword),
		RoleID:   role.ID,
	}

	// kirim ke DB
	if err := s.repo.Create(&user); err != nil {
		return nil, err
	}

	// Hubungkan kendaraan ke user yang baru mendaftar
	vehicle.UserID = &user.ID
	_ = s.vehicleRepo.Update(vehicle)

	return &user, nil
}

// get users

func (s *userService) GetUsers(page int, limit int) (utils.PaginatedResult[models.User], error) {
	if page < 1 {
		page = 1
	}

	// set default limit
	if limit < 3 {
		limit = 5
	}

	return s.repo.FindAll(page, limit)
}

// get user by id

func (s *userService) GetUserByID(id uint) (*models.User, error) {
	return s.repo.FindByID(id)
}

// delete user by id

func (s *userService) DeleteUserByID(id uint) error {
	// mencari apakah user ada (tidak asal hapus)
	user, err := s.repo.FindByID(id)

	if err != nil {
		return err
	}

	return s.repo.Delete(user)
}

// update password

func (s *userService) ChangePassword(id uint, req dto.ChangePasswordRequest) error {
	// find user by id
	user, err := s.repo.FindByID(id)
	if err != nil {
		return err
	}

	err = bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.OldPassword))
	if err != nil {
		return errors.New("incorrect old password")
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	user.Password = string(hashedPassword)

	return s.repo.Update(user)
}
