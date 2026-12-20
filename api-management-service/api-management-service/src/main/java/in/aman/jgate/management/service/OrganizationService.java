package in.aman.jgate.management.service;

import in.aman.jgate.management.Exception.ApiException;
import in.aman.jgate.management.Repsitory.ManagementUserRepository;
import in.aman.jgate.management.Repsitory.OrganizationRepository;
import in.aman.jgate.management.Repsitory.RoleRepository;
import in.aman.jgate.management.dto.requestDto.OrganizationRequest;
import in.aman.jgate.management.dto.requestDto.OrganizationStatusRequest;
import in.aman.jgate.management.dto.requestDto.TenantAdminRequest;
import in.aman.jgate.management.dto.requestDto.TenantOrganizationRequest;
import in.aman.jgate.management.dto.responseDto.OrganizationResponse;
import in.aman.jgate.management.dto.responseDto.TenantAdminResponse;
import in.aman.jgate.management.entity.ManagementUser;
import in.aman.jgate.management.entity.Organization;
import in.aman.jgate.management.entity.OrganizationStatus;
import in.aman.jgate.management.entity.Role;
import in.aman.jgate.management.event.GatewayConfigurationEventService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final ManagementUserRepository managementUserRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final TenantContext tenantContext;
    private final AuditService auditService;
    private final GatewayConfigurationEventService gatewayConfigurationEventService;

    public OrganizationService(OrganizationRepository organizationRepository,
                               ManagementUserRepository managementUserRepository,
                               RoleRepository roleRepository,
                               PasswordEncoder passwordEncoder,
                               TenantContext tenantContext,
                               AuditService auditService,
                               GatewayConfigurationEventService gatewayConfigurationEventService){
        this.organizationRepository = organizationRepository;
        this.managementUserRepository = managementUserRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.tenantContext = tenantContext;
        this.auditService = auditService;
        this.gatewayConfigurationEventService = gatewayConfigurationEventService;
    }

    @Transactional
    public OrganizationResponse create(OrganizationRequest request){

        long startedAt = System.nanoTime();

        //this function will check if the slug and the name is not there in the database already
        checkUnique(request.getName(), request.getSlug(), null);

        //nnow we will create the organization object
        Organization organization = new Organization();

        organization.setName(request.getName());
        organization.setSlug(request.getSlug());
        organization.setStatus(OrganizationStatus.PENDING);
        organization.setCreatedAt(LocalDateTime.now());
        organization.setUpdatedAt(LocalDateTime.now());

        organizationRepository.save(organization); //saving the created organization object in the database

        //now we have to return this in the form of organization response dto, the method for this is
        // already created in the entity class itself

        auditService.record(organization,
                "CREATE_ORGANIZATION",
                "ORGANIZATION",
                organization.getId().toString(),
                startedAt,
                "Organization created in PENDING status");

        return OrganizationResponse.from(organization);
    }

    @Transactional(readOnly = true)
    public List<OrganizationResponse> findAll(){
        List<OrganizationResponse> response = new ArrayList<>();


        //getting the list of the organizations from the db in which the status is not deleted.
        for(Organization organization : organizationRepository
                .findAllByStatusNot(OrganizationStatus.DELETED)){
            response.add(OrganizationResponse.from(organization));
        }

        return response;
    }

    @Transactional(readOnly = true)
    public OrganizationResponse findById(Long id){
        return OrganizationResponse.from(getOrganization(id));
    }

    @Transactional
    public OrganizationResponse update(Long id, OrganizationRequest request){
        long startedAt = System.nanoTime();

        Organization organization = getOrganization(id);

        checkUnique(request.getName(), request.getSlug(), id);
        organization.setName(request.getName());
        organization.setSlug(request.getSlug());
        organization.setUpdatedAt(LocalDateTime.now());

        auditService.record(
                organization,
                "UPDATE_ORGANIZATION",
                "ORGANIZATION",
                id.toString(),
                startedAt,
                "Organization name and slug updated"
        );

        gatewayConfigurationEventService.publish("ORGANIZATION_UPDATED",
                organization.getId(),
                null,
                null);

        return OrganizationResponse.from(organization);
    }

    @Transactional
    public OrganizationResponse changeStatus(Long id, OrganizationStatusRequest request){
        long startedAt = System.nanoTime();
        Organization organization = getOrganization(id);

        if(request.getStatus() == OrganizationStatus.DELETED){
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Use DELETE to soft-delete an organization");
        }

        organization.setStatus(request.getStatus());
        organization.setUpdatedAt(LocalDateTime.now());

        auditService.record(
                organization,
                "CHANGE_ORGANIZATION_STATUS",
                "ORGANIZATION",
                id.toString(),
                startedAt,
                "Status changed to " + request.getStatus()
        );

        gatewayConfigurationEventService.publish("ORGANIZATION_" + request.getStatus(),
                organization.getId(),
                null,
                null);

        return OrganizationResponse.from(organization);
    }

    @Transactional
    public void delete(Long id){
        long startedAt = System.nanoTime();

        Organization organization = getOrganization(id);
        organization.setStatus(OrganizationStatus.DELETED);
        organization.setDeletedAt(LocalDateTime.now());
        organization.setUpdatedAt(LocalDateTime.now());

        auditService.record(
                organization,
                "DELETE_ORGANIZATION",
                "ORGANIZATION",
                id.toString(),
                startedAt,
                "Organization soft deleted"
        );

        gatewayConfigurationEventService.publish(
                "ORGANIZATION_DELETED",
                organization.getId(),
                null,
                null
        );
    }

    @Transactional
    public TenantAdminResponse createTenantAdmin(Long organizationId, TenantAdminRequest request){
        long startedAt = System.nanoTime();

        Organization organization = getOrganization(organizationId);

        if(managementUserRepository.findByOrganizationId(organizationId).isPresent()){
            throw new ApiException(HttpStatus.CONFLICT,
                    "The organization has admin already present");
        }

        if(managementUserRepository.existsByUsername(request.getUsername())){
            throw new ApiException(HttpStatus.CONFLICT,
                    "Username already exists");
        }

        Role role = roleRepository.findByName("TENANT_ADMIN")
                .orElseThrow(() -> new ApiException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "TENANT_ADMIN role is missing"
                ));

        ManagementUser user = new ManagementUser();
        user.setOrganization(organization);
        user.setRole(role);
        user.setUsername(request.getUsername());
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setEnabled(request.isEnabled());
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());
        managementUserRepository.save(user);

        auditService.record(
                organization,
                "CREATE_TENANT_ADMIN",
                "MANAGEMENT_USER",
                user.getId().toString(),
                startedAt,
                "Tenant administrator created"
        );

        return TenantAdminResponse.from(user);
    }

    @Transactional(readOnly = true)
    public TenantAdminResponse getTenantAdminResponse(Long organizationId){
        return TenantAdminResponse.from(getTenantAdminEntity(organizationId));
    }

    @Transactional
    public TenantAdminResponse updateTenantAdmin(Long organizationId, TenantAdminRequest request){
        long startedAt = System.nanoTime();
        ManagementUser user = getTenantAdminEntity(organizationId);

        if(!user.getUsername().equals(request.getUsername()) &&
        managementUserRepository.existsByUsername(request.getUsername())) {
            throw new ApiException(HttpStatus.CONFLICT, "Username already exists");
        }

        user.setUsername(request.getUsername());
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setEnabled(request.isEnabled());
        user.setUpdatedAt(LocalDateTime.now());

        auditService.record(
                user.getOrganization(),
                "UPDATE_TENANT_ADMIN",
                "MANAGEMENT_USER",
                user.getId().toString(),
                startedAt,
                "Tenant administrator updated"
        );

        return TenantAdminResponse.from(user);
    }

    @Transactional
    public void deleteTenantAdmin(Long organizationId){
        long startedAt = System.nanoTime();

        ManagementUser user = getTenantAdminEntity(organizationId);

        auditService.record(
                user.getOrganization(),
                "DELETE_TENANT_ADMIN",
                "MANAGEMENT_USER",
                user.getId().toString(),
                startedAt,
                "Tenant administrator deleted"
        );

        managementUserRepository.delete(user);
    }

    // -->  methods for tenant admin

    @Transactional(readOnly = true)
    public OrganizationResponse getOwnOrganization(){
        //here we have to write a code for tenant fetching the org for the tenant organization
        return OrganizationResponse.from(tenantContext.getOrganization());
        //this function is fetching the organization from the auth's organization id
    }

    @Transactional
    public OrganizationResponse updateOwnOrganization(TenantOrganizationRequest request){
        long startedAt = System.nanoTime();

        Organization organization = tenantContext.getOrganization();

        if(!organization.getName().equalsIgnoreCase(request.getName()) &&
        organizationRepository.existsByNameIgnoreCase(request.getName())){
            throw new ApiException(HttpStatus.CONFLICT,
                    "Organization Name already exists");
        }

        //else set the new name for the orgnization
        organization.setName(request.getName());
        organization.setUpdatedAt(LocalDateTime.now());

        auditService.record(
                organization,
                "UPDATE_OWN_ORGANIZATION",
                "ORGANIZATION",
                organization.getId().toString(),
                startedAt,
                "Tenant updated its organization name"
        );

        return OrganizationResponse.from(organization);
    }



    private ManagementUser getTenantAdminEntity(Long organizationId){
        getOrganization(organizationId);
        return managementUserRepository.findByOrganizationId(organizationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tenant Admin not found"));
    }

    private Organization getOrganization(Long id){
        return organizationRepository.findByIdAndStatusNot(id, OrganizationStatus.DELETED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Organization not found"));
    }

    private void checkUnique(String name, String slug, Long currentId){
        if(organizationRepository.existsByNameIgnoreCase(name)){
            Organization current
                    =  currentId == null ? null
                    : organizationRepository
                    .findById(currentId)
                    .orElse(null);

            if(currentId == null || !current.getName().equalsIgnoreCase(name)){
                throw new ApiException(HttpStatus.CONFLICT, "Organization name already exists");
            }
        }

        if(organizationRepository.existsBySlugIgnoreCase(slug)){
            Organization current
                    = currentId == null ? null
                    : organizationRepository.findById(currentId).orElse(null);

            if(current == null || !current.getSlug().equalsIgnoreCase(slug)){
                throw new ApiException(HttpStatus.CONFLICT, "Organization with the slug already exists");
            }
        }
    }

}
